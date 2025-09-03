export interface StorageClient {
  uploadFile: (file: string, fileName: string, bucket: string) => Promise<void>
  uploadFileFromUrl: (url: string, fileName: string, bucket: string) => Promise<void>
  deleteFile: (fileName: string, bucket: string) => Promise<void>
  getFileUrl: (fileName: string, bucket: string) => Promise<string>
}

export const STORAGE_CLIENT = 'STORAGE_CLIENT'
