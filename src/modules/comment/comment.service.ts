import { HydratedDocument, Types } from "mongoose";
import { CreateCommentBodyDto, CreateCommentParamsDto, CreateReplyOnCommentParamsDto } from "./comment.dto";
import { IComment, IPost, IUser } from "../../common/interfaces";
import { CommentRepository, PostRepository, UserRepository } from "../../DB/repository";
import { notficationService, NotficationService, redisService, RedisService, s3Service, S3Service } from "../../common/services";
import { BadRequestException, NotFoundException } from "../../common/exceptions";
import { getAvailability } from "../../common/utils/post";

export class CommentService {
    private readonly userRepository: UserRepository;
    private readonly postRepository: PostRepository;
    private readonly commentRepository: CommentRepository;
    private readonly redis: RedisService;
    private readonly notfication: NotficationService;
    private readonly s3: S3Service;

    constructor() {
        this.userRepository = new UserRepository()
        this.postRepository = new PostRepository()
        this.commentRepository = new CommentRepository()
        this.redis = redisService
        this.notfication = notficationService
        this.s3 = s3Service
    }

    async createComment({ postId }: CreateCommentParamsDto, { tags, files = [], content }: CreateCommentBodyDto, user: HydratedDocument<IUser>): Promise<IComment> {
        const post = await this.postRepository.findOne({
            filter: {
                _id: postId,
                $or: getAvailability(user)
            }
        })
        if (!post) {
            throw new NotFoundException("Fail to find matching post")
        }

        const mentions: Types.ObjectId[] = [];
        const FCM_Token: string[] = []
        if (tags?.length) {
            const mentionedAccount = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            })
            if (mentionedAccount.length != tags.length) {
                throw new NotFoundException("Fail to Find some or all mentioned account")
            }
            for (const tag of tags) {
                mentions.push(Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Token.push(token))
            }

        }
        const folderId = post.folderId;
        let attachments: string[] = []
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files as Express.Multer.File[],
                path: `Post/${folderId}`
            })
        }

        const comment = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content as string,
                attachments,
                postId: post._id,
                tags: mentions
            }
        })
        if (!comment) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele } })
                })
            }
            throw new BadRequestException("Fail")
        }
        if (FCM_Token.length) {
            await this.notfication.sendNotfications({
                tokens: FCM_Token,
                data: {
                    title: "Post mention",
                    body: JSON.stringify({
                        message: `${user.username} mentioned you in his comment`,
                        postId: post._id,
                        commentId: comment._id
                    })
                }
            })
        }
        return comment.toJSON();
    }

    async replyOnComment({ postId, commentId }: CreateReplyOnCommentParamsDto, { tags, files = [], content }: CreateCommentBodyDto, user: HydratedDocument<IUser>): Promise<IComment> {
        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                postId: postId,
            },
            options: {
                populate: [{
                    path: "postId",
                    match: {
                        $or: getAvailability(user)
                    }
                }]
            }
        })
        if (!comment?.postId) {
            throw new NotFoundException("Fail to find matching comment")
        }

        const mentions: Types.ObjectId[] = [];
        const FCM_Token: string[] = []
        if (tags?.length) {
            const mentionedAccount = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            })
            if (mentionedAccount.length != tags.length) {
                throw new NotFoundException("Fail to Find some or all mentioned account")
            }
            for (const tag of tags) {
                mentions.push(Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Token.push(token))
            }

        }
        const post = comment.postId as HydratedDocument<IPost>
        const folderId = post.folderId;
        let attachments: string[] = []
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files as Express.Multer.File[],
                path: `Post/${folderId}`
            })
        }

        const reply = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content as string,
                attachments,
                postId: post._id,
                commentId: comment._id,
                tags: mentions
            }
        })
        if (!reply) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele } })
                })
            }
            throw new BadRequestException("Fail")
        }
        if (FCM_Token.length) {
            await this.notfication.sendNotfications({
                tokens: FCM_Token,
                data: {
                    title: "Post mention",
                    body: JSON.stringify({
                        message: `${user.username} mentioned you in his comment`,
                        postId: post._id,
                        commentId: comment._id,
                        replyId: reply._id,
                    })
                }
            })
        }
        return reply.toJSON();
    }

}
export const commentService = new CommentService()