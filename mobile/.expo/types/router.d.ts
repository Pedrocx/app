/* eslint-disable */
import * as Router from 'expo-router';

export * from 'expo-router';

declare module 'expo-router' {
  export namespace ExpoRouter {
    export interface __routes<T extends string | object = string> {
      hrefInputParams: { pathname: Router.RelativePathString, params?: Router.UnknownInputParams } | { pathname: Router.ExternalPathString, params?: Router.UnknownInputParams } | { pathname: `/_sitemap`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}` | `/`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}/join` | `/join`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}/waiting` | `/waiting`; params?: Router.UnknownInputParams; } | { pathname: `${'/(game)'}` | `/`; params?: Router.UnknownInputParams; };
      hrefOutputParams: { pathname: Router.RelativePathString, params?: Router.UnknownOutputParams } | { pathname: Router.ExternalPathString, params?: Router.UnknownOutputParams } | { pathname: `/_sitemap`; params?: Router.UnknownOutputParams; } | { pathname: `${'/(auth)'}` | `/`; params?: Router.UnknownOutputParams; } | { pathname: `${'/(auth)'}/join` | `/join`; params?: Router.UnknownOutputParams; } | { pathname: `${'/(auth)'}/waiting` | `/waiting`; params?: Router.UnknownOutputParams; } | { pathname: `${'/(game)'}` | `/`; params?: Router.UnknownOutputParams; };
      href: Router.RelativePathString | Router.ExternalPathString | `/_sitemap${`?${string}` | `#${string}` | ''}` | `${'/(auth)'}${`?${string}` | `#${string}` | ''}` | `/${`?${string}` | `#${string}` | ''}` | `${'/(auth)'}/join${`?${string}` | `#${string}` | ''}` | `/join${`?${string}` | `#${string}` | ''}` | `${'/(auth)'}/waiting${`?${string}` | `#${string}` | ''}` | `/waiting${`?${string}` | `#${string}` | ''}` | `${'/(game)'}${`?${string}` | `#${string}` | ''}` | `/${`?${string}` | `#${string}` | ''}` | { pathname: Router.RelativePathString, params?: Router.UnknownInputParams } | { pathname: Router.ExternalPathString, params?: Router.UnknownInputParams } | { pathname: `/_sitemap`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}` | `/`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}/join` | `/join`; params?: Router.UnknownInputParams; } | { pathname: `${'/(auth)'}/waiting` | `/waiting`; params?: Router.UnknownInputParams; } | { pathname: `${'/(game)'}` | `/`; params?: Router.UnknownInputParams; };
    }
  }
}
