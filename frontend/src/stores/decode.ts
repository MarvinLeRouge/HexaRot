import { defineStore } from 'pinia'
import { markRaw } from 'vue'
import { postJson, ApiError } from '../api/client'
import { normalizeKeyInput } from '../utils/key-format'

export type DecodeStatus = 'idle' | 'loading' | 'success' | 'error'

/** One block rotation decode applies, as [x, y, angleIndex]: x and y in blocks, angle = angleIndex * 90 degrees. */
export type DecodeStep = [number, number, number]

/** What POST /decode returns with `steps: true`, besides the message. */
export interface DecodeAnimationData {
  /** Hex colours, indexed by the digits of the grid rows. */
  palette: string[]
  scrambled: string[]
  unrotated: string[]
  pivotBlockSize: number
  /** Direction shared by every step. */
  direction: 'cw' | 'ccw'
  steps: DecodeStep[]
}

type DecodeResponse = { message: string } & Partial<DecodeAnimationData>

interface DecodeState {
  file: File | null
  keyInput: string
  status: DecodeStatus
  result: string | null
  /** Ask the server for the animation steps. */
  animate: boolean
  animation: DecodeAnimationData | null
  resultStale: boolean
  errorMessage: string | null
  errorCode: 'tooLarge' | 'network' | 'unknown' | null
}

function initialState(): DecodeState {
  return {
    file: null,
    keyInput: '',
    status: 'idle',
    result: null,
    animate: true,
    animation: null,
    resultStale: false,
    errorMessage: null,
    errorCode: null,
  }
}

function detectFormat(file: File): 'png' | 'svg' {
  return /\.svg$/i.test(file.name) ? 'svg' : 'png'
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = reader.result as string
      resolve(dataUrl.slice(dataUrl.indexOf(',') + 1))
    }
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

export const useDecodeStore = defineStore('decode', {
  state: initialState,
  actions: {
    async submit(): Promise<void> {
      const file = this.file
      if (!file) return

      this.status = 'loading'
      this.errorMessage = null
      this.errorCode = null
      // `result` and `resultStale` are deliberately left untouched here: a
      // failed submit should not destroy a previous successful result. Only
      // a successful response replaces it, below.

      try {
        const format = detectFormat(file)
        const cryptogram = format === 'png' ? await readFileAsBase64(file) : await readFileAsText(file)

        const { message, palette, scrambled, unrotated, pivotBlockSize, direction, steps } = await postJson<DecodeResponse>('/decode', {
          cryptogram,
          format,
          key: normalizeKeyInput(this.keyInput),
          ...(this.animate && { steps: true }),
        })
        this.result = message
        // markRaw: a plan can hold hundreds of thousands of steps, Vue must not proxy them.
        this.animation =
          palette && scrambled && unrotated && pivotBlockSize && direction && steps
            ? markRaw({ palette, scrambled, unrotated, pivotBlockSize, direction, steps })
            : null
        this.resultStale = false
        this.status = 'success'
      } catch (err) {
        if (err instanceof ApiError && err.status === 413) {
          this.errorMessage = null
          this.errorCode = 'tooLarge'
        } else if (err instanceof ApiError && err.code === 'http') {
          this.errorMessage = err.message
        } else if (err instanceof ApiError && err.code === 'network') {
          this.errorMessage = null
          this.errorCode = 'network'
        } else {
          this.errorMessage = null
          this.errorCode = 'unknown'
        }
        this.status = 'error'
      }
    },
    reset(): void {
      Object.assign(this, initialState())
    },
    /** Marks a previous result stale once the parameters that produced it have changed. */
    invalidateResult(): void {
      if (this.status !== 'success') return
      this.resultStale = true
    },
  },
})
