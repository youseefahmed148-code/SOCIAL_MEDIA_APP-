import express, { NextFunction, Request, Response } from 'express'
import { authRouter, postRouter, userRouter } from './modules'
import { globalErrorHandler } from './middleware'
import { PORT } from './config/config'
import connectDB from './DB/connection.db'
import { redisService, s3Service } from './common/services'
import { pipeline } from 'node:stream'
import { promisify } from 'node:util'
import { successResponse } from './common/response'
import cors from 'cors'

const s3WriteStream = promisify(pipeline)
const bootstrap = async (): Promise<void> => {
    const app: express.Express = express()
    app.use(express.json(),cors())
    app.get('/', (req: Request, res: Response, next: NextFunction):express.Response => {
        return res.status(200).json({ message: "landing page" })
    })
    // application-routing
    app.use("/auth", authRouter)
    app.use("/user", userRouter)
    app.use("/post", postRouter)
    app.get("/uploads/*path", async (req: Request, res: Response, next: NextFunction) => {
        const { download, filename } = req.query as { download: string, filename: string }
        const { path } = req.params as { path: string[] }
        const Key = path.join('/')
        const { Body, ContentType } = await s3Service.getAsset({ Key })
        res.setHeader(
            "Content-Type",
            ContentType || "application/octet-stream"
        );
        res.set("Cross-Origin-Resource-Policy", "cross-origin");

        if (download === "true") {
            res.setHeader("Content-Disposition", `attachment; filename="${filename || Key.split("/").pop()}"`); // only apply it for  download
        }

        return await s3WriteStream(Body as NodeJS.ReadableStream, res)
    })
    app.get("/pre-signed/*path", async (req: Request, res: Response, next: NextFunction) => {
        const { download, filename } = req.query as { download: string, filename: string }
        const { path } = req.params as { path: string[] }
        const Key = path.join('/')
        const url = await s3Service.createPreSignedFetchLink({Key,download,filename})        
        return successResponse({res,data:{url}})
    })
    app.get('/*dommy', (req: Request, res: Response, next: NextFunction) => {
        res.status(404).json({ message: "Invalid application routing" })
    })

    // application-error
    app.use(globalErrorHandler)

    // DB
    await connectDB()
    await redisService.connect()

    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT} 🌸`);

    })

    console.log(`Application bootstrapped successfully 👌`);

}
export default bootstrap