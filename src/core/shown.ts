/**
 * Until what was just put on the page has been seen (two frames), or `most` ms have gone. Without the limit loading stood
 * still in a tab nobody was looking at: a page in the background is given a frame a second, or none.
 */
export function shown(most: number): Promise<void> {
  return new Promise((resolve) => {
    const late = setTimeout(resolve, most);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(late);
        resolve();
      }),
    );
  });
}
