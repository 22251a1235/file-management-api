const fs = require('fs');
const {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  CreateBucketCommand,
  ListBucketsCommand,
} = require('@aws-sdk/client-s3');
const logger = require('../../config/logger');

/**
 * AWS S3 Storage Driver
 * Interacts with AWS S3 or LocalStack S3 simulation using the AWS SDK for JavaScript v3.
 */
class S3StorageDriver {
  constructor() {
    this.bucket = process.env.AWS_S3_BUCKET || 'file-management-bucket';
    this.region = process.env.AWS_REGION || 'us-east-1';

    const clientConfig = {
      region: this.region,
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
      },
    };

    // If using LocalStack (custom endpoint), configure endpoint and path style
    if (process.env.AWS_S3_ENDPOINT) {
      clientConfig.endpoint = process.env.AWS_S3_ENDPOINT;
      clientConfig.forcePathStyle = process.env.AWS_S3_FORCE_PATH_STYLE === 'true';
    }

    this.s3 = new S3Client(clientConfig);
  }

  /**
   * Ensure target S3 bucket exists in LocalStack or AWS.
   */
  async ensureBucketExists() {
    try {
      const data = await this.s3.send(new ListBucketsCommand({}));
      const exists = data.Buckets && data.Buckets.some((b) => b.Name === this.bucket);
      if (!exists) {
        await this.s3.send(new CreateBucketCommand({ Bucket: this.bucket }));
        logger.info(`S3StorageDriver: Created bucket "${this.bucket}" in S3/LocalStack.`);
      }
    } catch (err) {
      logger.warn(`S3StorageDriver: Could not verify/create bucket: ${err.message}`);
    }
  }

  /**
   * Upload file to S3 bucket.
   * Removes temporary file from local storage after successful S3 upload.
   */
  async save(file) {
    await this.ensureBucketExists();

    const fileStream = fs.createReadStream(file.path);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: file.filename,
      Body: fileStream,
      ContentType: file.mimetype,
      ContentLength: file.size,
    });

    await this.s3.send(command);
    logger.info(`S3StorageDriver: Uploaded object "${file.filename}" to bucket "${this.bucket}"`);

    // Remove local staging file created by multer
    if (file.path && fs.existsSync(file.path)) {
      try {
        fs.unlinkSync(file.path);
      } catch (err) {}
    }

    return {
      storedName: file.filename,
      size: file.size,
      bucket: this.bucket,
    };
  }

  /**
   * Check if object exists in S3 bucket.
   */
  async exists(storedName) {
    try {
      await this.s3.send(
        new HeadObjectCommand({
          Bucket: this.bucket,
          Key: storedName,
        })
      );
      return true;
    } catch (err) {
      if (err.name === 'NotFound' || err.$metadata?.httpStatusCode === 404) {
        return false;
      }
      throw err;
    }
  }

  /**
   * Retrieve file as a readable stream from S3.
   */
  async getStream(storedName) {
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: storedName,
    });

    const response = await this.s3.send(command);
    // response.Body is a Readable stream in Node.js
    return response.Body;
  }

  /**
   * Delete object from S3 bucket.
   */
  async delete(storedName) {
    try {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storedName,
      });

      await this.s3.send(command);
      logger.info(`S3StorageDriver: Deleted object "${storedName}" from bucket "${this.bucket}"`);
      return true;
    } catch (err) {
      logger.error(`S3StorageDriver: Failed to delete "${storedName}": ${err.message}`);
      return false;
    }
  }
}

module.exports = S3StorageDriver;
