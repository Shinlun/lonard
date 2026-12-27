import { Buffer } from 'node:buffer'
import { EntityManager } from '@mikro-orm/postgresql'
import sharp from 'sharp'
import { StorageClient } from './clients/storage-client.interface'
import { MediaService } from './media.service'

function createService(existingFiles: string[]) {
  const uploadFile = jest.fn().mockResolvedValue(undefined)
  const fileExists = jest.fn(async (fileName: string) => existingFiles.includes(fileName))
  const service = new MediaService({ uploadFile, fileExists } as unknown as StorageClient, {} as EntityManager)

  return { service, getUploadedNames: () => uploadFile.mock.calls.map(call => call[1]).sort() }
}

describe('uploadImageIfMissing', () => {
  const allFiles = ['photo.jpg', 'photo.jpg.medium.webp', 'photo.jpg.thumb.webp']

  it.each([
    ['nothing is in the bucket', []],
    ['a variant is missing', ['photo.jpg', 'photo.jpg.medium.webp']],
  ])('uploads the image and its variants when %s', async (_, existingFiles) => {
    const image = await sharp({ create: { width: 12, height: 8, channels: 3, background: '#336699' } }).jpeg().toBuffer()
    const { service, getUploadedNames } = createService(existingFiles)

    await service.uploadImageIfMissing(image, 'photo.jpg', 'bucket', 'image/jpeg')

    expect(getUploadedNames()).toEqual(allFiles)
  })

  it('uploads nothing when all the files are there', async () => {
    const { service, getUploadedNames } = createService(allFiles)

    await service.uploadImageIfMissing(Buffer.from(''), 'photo.jpg', 'bucket', 'image/jpeg')

    expect(getUploadedNames()).toEqual([])
  })

  it('throws when the variants cannot be generated', async () => {
    const { service } = createService([])

    await expect(service.uploadImageIfMissing(Buffer.from('not an image'), 'photo.jpg', 'bucket', 'image/jpeg')).rejects.toThrow('photo.jpg')
  })
})
