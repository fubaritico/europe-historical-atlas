/**
 * The browser's file chooser for an image (CARTO-697): a hidden `<input type="file">` the page clicks, answered by
 * the file the author picks or by `null` when they cancel.
 */

/** The part of the page the chooser needs. */
export interface ImagePickerPage {
  /**
   * Make an element.
   * @param tag - `input`
   * @returns the input
   */
  createElement: (tag: 'input') => HTMLInputElement
}

/**
 * Ask the author for an image file.
 * @param page - the page, for its `createElement`; the real `document` in the application
 * @returns the file picked, or `null` when the chooser is cancelled
 */
export function pickImageFile(page: ImagePickerPage): Promise<File | null> {
  return new Promise((resolve) => {
    const input = page.createElement('input')
    input.type = 'file'
    input.accept = 'image/*'
    input.addEventListener('change', () => {
      resolve(input.files?.item(0) ?? null)
    })
    // A cancelled chooser fires `cancel` on current browsers; without it the promise would wait for ever.
    input.addEventListener('cancel', () => {
      resolve(null)
    })
    input.click()
  })
}
