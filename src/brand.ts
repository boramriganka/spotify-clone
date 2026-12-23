/** The product name lives here and nowhere else in the app, so renaming it is a one-line change.
 *  public/index.html and public/manifest.json carry their own copies. */
export const BRAND = 'Spotify Neo';

export const pageTitle = (page?: string) => (page ? `${page}, ${BRAND}` : BRAND);
