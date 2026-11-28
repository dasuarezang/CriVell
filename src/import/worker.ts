import { readCv } from './read'

self.onmessage = async (event: MessageEvent<Uint8Array>) => {
  self.postMessage(await readCv(event.data))
}
