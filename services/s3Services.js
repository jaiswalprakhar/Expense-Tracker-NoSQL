const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");

// Initialize client once outside the function to reuse connections
const s3Client = new S3Client({
    region: process.env.AWS_REGION, // e.g., 'us-east-1'
    credentials: {
        accessKeyId: process.env.IAM_USER_KEY,
        secretAccessKey: process.env.IAM_USER_SECRET_KEY,
    },
});

const uploadToS3 = async (data, fileName) => {
    const params = {
        Bucket: process.env.BUCKET_NAME,
        Key: fileName,
        Body: data,
        ContentType: 'application/pdf',
        ContentDisposition: 'attachment',
        ACL: 'public-read'
    }

    try {
        const command = new PutObjectCommand(params);
        await s3Client.send(command);
        
        // Construct the public URL
        return `https://${process.env.BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${fileName}`;
    } catch (err) {
        throw new Error(`S3 Upload Failed: ${err.message}`);
    }
}

module.exports = { uploadToS3 };