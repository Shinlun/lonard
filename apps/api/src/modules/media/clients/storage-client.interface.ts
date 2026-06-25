import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'

export interface StorageClient {
  uploadFile: (stream: Readable | Buffer | string, fileName: string, bucket: string) => Promise<void>
  uploadFileFromUrl: (url: string, fileName: string, bucket: string) => Promise<void>
  deleteFile: (fileName: string, bucket: string) => Promise<void>
  getFileUrl: (fileName: string, bucket: string) => Promise<string>
}

export const STORAGE_CLIENT = 'STORAGE_CLIENT'
