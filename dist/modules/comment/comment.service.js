"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.commentService = exports.CommentService = void 0;
const mongoose_1 = require("mongoose");
const repository_1 = require("../../DB/repository");
const services_1 = require("../../common/services");
const exceptions_1 = require("../../common/exceptions");
const post_1 = require("../../common/utils/post");
class CommentService {
    userRepository;
    postRepository;
    commentRepository;
    redis;
    notfication;
    s3;
    constructor() {
        this.userRepository = new repository_1.UserRepository();
        this.postRepository = new repository_1.PostRepository();
        this.commentRepository = new repository_1.CommentRepository();
        this.redis = services_1.redisService;
        this.notfication = services_1.notficationService;
        this.s3 = services_1.s3Service;
    }
    async createComment({ postId }, { tags, files = [], content }, user) {
        const post = await this.postRepository.findOne({
            filter: {
                _id: postId,
                $or: (0, post_1.getAvailability)(user)
            }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to find matching post");
        }
        const mentions = [];
        const FCM_Token = [];
        if (tags?.length) {
            const mentionedAccount = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            });
            if (mentionedAccount.length != tags.length) {
                throw new exceptions_1.NotFoundException("Fail to Find some or all mentioned account");
            }
            for (const tag of tags) {
                mentions.push(mongoose_1.Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Token.push(token));
            }
        }
        const folderId = post.folderId;
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `Post/${folderId}`
            });
        }
        const comment = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                postId: post._id,
                tags: mentions
            }
        });
        if (!comment) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele }; })
                });
            }
            throw new exceptions_1.BadRequestException("Fail");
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
            });
        }
        return comment.toJSON();
    }
    async replyOnComment({ postId, commentId }, { tags, files = [], content }, user) {
        const comment = await this.commentRepository.findOne({
            filter: {
                _id: commentId,
                postId: postId,
            },
            options: {
                populate: [{
                        path: "postId",
                        match: {
                            $or: (0, post_1.getAvailability)(user)
                        }
                    }]
            }
        });
        if (!comment?.postId) {
            throw new exceptions_1.NotFoundException("Fail to find matching comment");
        }
        const mentions = [];
        const FCM_Token = [];
        if (tags?.length) {
            const mentionedAccount = await this.userRepository.find({
                filter: {
                    _id: { $in: tags }
                }
            });
            if (mentionedAccount.length != tags.length) {
                throw new exceptions_1.NotFoundException("Fail to Find some or all mentioned account");
            }
            for (const tag of tags) {
                mentions.push(mongoose_1.Types.ObjectId.createFromHexString(tag));
                (await this.redis.getFCMs(tag) || []).map(token => FCM_Token.push(token));
            }
        }
        const post = comment.postId;
        const folderId = post.folderId;
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `Post/${folderId}`
            });
        }
        const reply = await this.commentRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                postId: post._id,
                commentId: comment._id,
                tags: mentions
            }
        });
        if (!reply) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele }; })
                });
            }
            throw new exceptions_1.BadRequestException("Fail");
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
            });
        }
        return reply.toJSON();
    }
}
exports.CommentService = CommentService;
exports.commentService = new CommentService();
