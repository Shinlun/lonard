import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'

export interface StorageClient {
  uploadFile: (stream: Readable | Buffer | string, fileName: string, bucket: string, contentType?: string) => Promise<void>
  uploadFileFromUrl: (url: string, fileName: string, bucket: string) => Promise<void>
  fileExists: (fileName: string, bucket: string) => Promise<boolean>
  deleteFile: (fileName: string, bucket: string) => Promise<void>
  downloadFile: (fileName: string, bucket: string) => Promise<Buffer>
  getFileUrl: (fileName: string, bucket: string, expirySeconds?: number) => Promise<string>
}

export const STORAGE_CLIENT = 'STORAGE_CLIENT'
