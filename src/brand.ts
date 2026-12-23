/** The runout is the last stretch of groove beside the label. The needle only gets there if you hear the whole song.
 *  public/index.html, public/manifest.json and the images beside them carry their own copies of the name. */
export const BRAND = 'Runout';

export const pageTitle = (page?: string) => (page ? `${page}, ${BRAND}` : BRAND);
