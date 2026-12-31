/** the commit the build came from (vite.config.ts) */
declare const __BUILD__: string;
/** The packed 3D models' file under the site root (vite.config.ts), or '' where there is no pack (the dev server). */
declare const __MODELS__: string;
/** Where audio, fx and tex are under the site root (vite.config.ts): '' or a folder named after what is in it. */
declare const __FILES__: string;
interface Window {
  /** index.html: load the page again, if it has not been tried too often. False if it has. */
  __again?: () => boolean;
  /** index.html: the game is up, so the next hitch starts counting from nothing */
  __arrivedSafe?: () => void;
}
