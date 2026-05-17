package main

import (
	"context"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/gorilla/mux"
	"github.com/joho/godotenv"

	// Infrastructure
	authInfra "github.com/kuromi-cat/backend/internal/infrastructure/auth"
	"github.com/kuromi-cat/backend/internal/infrastructure/database"
	wsInfra "github.com/kuromi-cat/backend/internal/infrastructure/websocket"

	// Adapters — repositories
	pgRepos "github.com/kuromi-cat/backend/internal/adapters/repositories/postgres"

	// Adapters — handlers
	"github.com/kuromi-cat/backend/internal/adapters/handlers/rest"
	wsHandler "github.com/kuromi-cat/backend/internal/adapters/handlers/ws"

	// Use cases
	authUC   "github.com/kuromi-cat/backend/internal/usecases/auth"
	coupleUC "github.com/kuromi-cat/backend/internal/usecases/couple"

	// Middleware
	"github.com/kuromi-cat/backend/pkg/middleware"
)

func main() {
	_ = godotenv.Load()

	// ---- Logger ----------------------------------------------------------
	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	}))
	slog.SetDefault(logger)

	// ---- Database --------------------------------------------------------
	dbCfg := database.Config{
		Host:            getenv("DB_HOST", "localhost"),
		Port:            5432,
		User:            getenv("DB_USER", "postgres"),
		Password:        mustGetenv("DB_PASSWORD"),
		DBName:          getenv("DB_NAME", "kuromi_cat"),
		SSLMode:         getenv("DB_SSL_MODE", "disable"),
		MaxConns:        25,
		MinConns:        5,
		MaxConnLifetime: 30 * time.Minute,
		MaxConnIdleTime: 5 * time.Minute,
	}

	initCtx, initCancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer initCancel()

	pool, err := database.NewPool(initCtx, dbCfg)
	if err != nil {
		slog.Error("failed to connect to database", "error", err)
		os.Exit(1)
	}
	defer pool.Close()
	slog.Info("database connection established")

	// ---- Repositories ----------------------------------------------------
	userRepo   := pgRepos.NewUserRepository(pool)
	coupleRepo := pgRepos.NewCoupleRepository(pool)
	petRepo    := pgRepos.NewPetStateRepository(pool)
	postitRepo := pgRepos.NewPostItRepository(pool)
	pearlRepo  := pgRepos.NewPearlRepository(pool)

	// ---- Infrastructure services -----------------------------------------
	jwtSecret := mustGetenv("JWT_SECRET")
	jwtExpHours := 24 * time.Hour
	jwtSvc := authInfra.NewJWTService(jwtSecret, jwtExpHours)

	// ---- WebSocket Hub ---------------------------------------------------
	hub := wsInfra.NewHub()
	go hub.Run()
	slog.Info("websocket hub started")

	// ---- Use Cases -------------------------------------------------------
	authUseCase   := authUC.NewUseCase(userRepo, coupleRepo, jwtSvc)
	coupleUseCase := coupleUC.NewUseCase(coupleRepo)

	// ---- Handlers --------------------------------------------------------
	authHandler   := rest.NewAuthHandler(authUseCase)
	coupleHandler := rest.NewCoupleHandler(coupleUseCase)
	wsH           := wsHandler.NewHandler(hub, petRepo, postitRepo, pearlRepo, coupleRepo)

	// ---- Router ----------------------------------------------------------
	r := mux.NewRouter()
	r.Use(loggingMiddleware)

	// Rutas públicas (sin Auth middleware)
	r.HandleFunc("/health", healthHandler).Methods(http.MethodGet)
	r.HandleFunc("/auth/create-base", authHandler.CreateBase).Methods(http.MethodPost)
	r.HandleFunc("/auth/join-base",   authHandler.JoinBase).Methods(http.MethodPost)

	// Rutas protegidas — el subrouter aplica el middleware Auth
	authMW := middleware.Auth(jwtSvc)

	protected := r.NewRoute().Subrouter()
	protected.Use(authMW)
	protected.HandleFunc("/couples",      coupleHandler.Create).Methods(http.MethodPost)
	protected.HandleFunc("/couples/join", coupleHandler.Join).Methods(http.MethodPost)
	protected.HandleFunc("/couples/me",   coupleHandler.GetMine).Methods(http.MethodGet)

	// WebSocket — el token llega como query param, extractBearerToken lo maneja
	protected.HandleFunc("/ws/{coupleID}", wsH.ServeWS)

	// ---- HTTP Server -----------------------------------------------------
	addr := ":" + getenv("PORT", "8080")
	srv := &http.Server{
		Addr:         addr,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  120 * time.Second,
	}

	go func() {
		slog.Info("server listening", "addr", addr)
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			slog.Error("server error", "error", err)
			os.Exit(1)
		}
	}()

	// ---- Graceful shutdown -----------------------------------------------
	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	slog.Info("shutting down server…")
	shutdownCtx, shutdownCancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer shutdownCancel()

	if err := srv.Shutdown(shutdownCtx); err != nil {
		slog.Error("graceful shutdown failed", "error", err)
	}
	slog.Info("server stopped")
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

func healthHandler(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	_, _ = w.Write([]byte(`{"status":"ok","service":"kuromi-cat-backend"}`))
}

func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		next.ServeHTTP(w, r)
		slog.Info("http",
			"method", r.Method,
			"path", r.URL.Path,
			"duration_ms", time.Since(start).Milliseconds(),
		)
	})
}

func getenv(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

func mustGetenv(key string) string {
	v := os.Getenv(key)
	if v == "" {
		slog.Error("required env var not set", "key", key)
		os.Exit(1)
	}
	return v
}
