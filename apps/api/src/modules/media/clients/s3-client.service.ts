import { Buffer } from 'node:buffer'
import { Readable } from 'node:stream'
import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common'
import * as Minio from 'minio'
import { config } from 'src/config/env.config'
import { StorageClient } from './storage-client.interface'

const useSSL = config.env === 'production'

@Injectable()
export class S3Service implements StorageClient, OnApplicationBootstrap {
  private readonly logger = new Logger(S3Service.name)
  private readonly minioClient: Minio.Client

  constructor() {
    this.minioClient = new Minio.Client({
      endPoint: config.storage.endpoint,
      port: config.storage.port,
      useSSL,
      accessKey: config.storage.accessKey,
      secretKey: config.storage.secretKey,
      region: config.storage.region,
    })
  }

  async onApplicationBootstrap() {
    await this.initBucket()
  }

  async uploadFile(stream: Readable | Buffer | string, fileName: string, bucket: string): Promise<void> {
    await this.minioClient.putObject(bucket, fileName, stream)
  }

  async uploadFileFromUrl(url: string, fileName: string, bucket: string): Promise<void> {
    try {
      const response = await fetch(url)

      if (!response.ok || !response.body) {
        throw new Error(`Failed to fetch: ${response.statusText}`)
      }

      const contentType = response.headers.get('content-type') || 'application/octet-stream'
      const contentLengthHeader = response.headers.get('content-length')
      const contentLength = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : undefined

      const nodeStream = await this.readableWebStreamToNodeStream(response.body)

      await this.minioClient.putObject(bucket, fileName, nodeStream, contentLength, {
        'Content-Type': contentType,
      })

      this.logger.log(`Successfully uploaded "${fileName}" from "${url}"`)
    }
    catch (err) {
      this.logger.error(`Could not upload "${fileName}" from "${url}"`)

      throw err
    }
  }

  async deleteFile(fileName: string, bucket: string): Promise<void> {
    await this.minioClient.removeObject(bucket, fileName)
  }

  async getFileUrl(fileId: string, bucket: string): Promise<string> {
    return this.minioClient.presignedGetObject(bucket, fileId)
  }

  private async readableWebStreamToNodeStream(webStream: ReadableStream<Uint8Array>) {
    const reader = webStream.getReader()
    return new Readable({
      async read() {
        try {
          const { done, value } = await reader.read()
          if (done) {
            this.push(null)
          }
          else {
            this.push(value)
          }
        }
        catch (err) {
          this.destroy(err as Error)
        }
      },
    })
  }

  private async initBucket() {
    try {
      const bucketExists = await this.minioClient.bucketExists(config.storage.bucket)

      if (!bucketExists) {
        await this.minioClient.makeBucket(config.storage.bucket, config.storage.region)
        // await this.minioClient.setBucketPolicy(config.storage.bucket, JSON.stringify(BUCKET_POLICY))

        this.logger.log(`Bucket "${config.storage.bucket}" created.`)
      }
      else {
        this.logger.log(`Bucket "${config.storage.bucket}" already exists.`)
      }
    }
    catch (err) {
      if (
        err instanceof Minio.S3Error
        && (err.code === 'BucketAlreadyOwnedByYou' || err.message?.includes('you already own it'))
      ) {
        this.logger.warn(`Bucket "${config.storage.bucket}" already exists.`)
      }
      else {
        this.logger.error('Error initializing storage bucket')
        throw err
      }
    }
  }
}
