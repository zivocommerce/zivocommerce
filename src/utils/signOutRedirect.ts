/** Hard-navigate to logout feedback page; sign-out runs there to avoid auth-guard races. */
export function signOutAndRedirect(targetPath: string) {
  window.location.assign(targetPath);
}
