declare const __NATIVE__: boolean | undefined;
/** True in the Android app, false on the website (and in the test scripts). */
export const NATIVE: boolean = typeof __NATIVE__ !== "undefined" && !!__NATIVE__;
