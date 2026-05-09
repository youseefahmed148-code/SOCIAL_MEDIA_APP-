import crypto from 'node:crypto'
import { ENC_BYTE } from '../../../config/config';
import { BadRequestException } from '../../exceptions';


const IV_LENGTH = 16;

const ENCRYPTION_SECRET_KEY = Buffer.from(ENC_BYTE)

export const generateEncrption = async (plaintext: string): Promise<string> => {
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipherIvVector = crypto.createCipheriv('aes-256-cbc', ENCRYPTION_SECRET_KEY, iv)

    let cipherText = cipherIvVector.update(plaintext, 'utf-8', 'hex')
    cipherText += cipherIvVector.final('hex')
    return `${iv.toString('hex')}:${cipherText}`
}

export const generateDecryption = async (cipherText: string): Promise<string> => {
    const [iv, encryptText] = cipherText.split(":") || [] as string[]
    if (!iv || !encryptText) {
        throw new BadRequestException ("Invalid encryption parts")
    }
    const binaryLikeIv = Buffer.from(iv, 'hex');

    const deCipherTvVector = crypto.createDecipheriv('aes-256-cbc', ENCRYPTION_SECRET_KEY, binaryLikeIv);
    let plaintext = deCipherTvVector.update(encryptText, 'hex', 'utf-8');
    plaintext += deCipherTvVector.final('utf-8')
    return plaintext
}
