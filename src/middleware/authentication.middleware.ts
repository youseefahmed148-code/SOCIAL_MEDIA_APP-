
import type { NextFunction, Request, Response } from 'express'
import { BadRequestException } from '../common/exceptions'
import { TokenService } from '../common/services'
import { TokenTypeEnum } from '../common/enums'

export const Authentication = (tokenType:TokenTypeEnum=TokenTypeEnum.ACCESS) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const tokenservice = new TokenService()
        const [key, credential] = req.headers?.authorization?.split(" ") || [];
        if (!key || !credential) {
            throw new BadRequestException('Missing authorization parts')

        }
        switch (key) {
            case "Basic":
                break;
            default:
                const {decode,user} = await tokenservice.decodeToken({ token: credential, tokenType })
                req.user = user;
                req.decode = decode
                break;
        }

        next()
    }
}