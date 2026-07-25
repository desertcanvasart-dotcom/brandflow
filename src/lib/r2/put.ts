import { PutObjectCommand } from '@aws-sdk/client-s3'
import { r2Client } from './client'

/**
 * Upload a buffer to R2 from the server.
 *
 * presign.ts covers the browser path (presigned PUT, uploaded by the
 * client). This is for bytes the server itself produced — generated
 * invoice PDFs — which never pass through a browser.
 */
export async function putObject(
  key: string,
  body: Buffer,
  contentType: string,
): Promise<string> {
  await r2Client.send(
    new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_NAME!,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  )

  return `${process.env.R2_PUBLIC_URL}/${key}`
}
