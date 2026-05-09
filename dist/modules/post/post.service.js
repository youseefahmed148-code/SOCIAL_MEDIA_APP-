"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.postService = exports.PostService = void 0;
const mongoose_1 = require("mongoose");
const repository_1 = require("../../DB/repository");
const services_1 = require("../../common/services");
const exceptions_1 = require("../../common/exceptions");
const node_crypto_1 = require("node:crypto");
const post_1 = require("../../common/utils/post");
const objectId_1 = require("../../common/utils/objectId");
class PostService {
    userRepository;
    postRepository;
    redis;
    notfication;
    s3;
    constructor() {
        this.userRepository = new repository_1.UserRepository();
        this.postRepository = new repository_1.PostRepository();
        this.redis = services_1.redisService;
        this.notfication = services_1.notficationService;
        this.s3 = services_1.s3Service;
    }
    async postList({ page, size, search }, user) {
        const posts = await this.postRepository.paginate({
            filter: {
                $or: (0, post_1.getAvailability)(user),
                ...(search ? { content: { $regex: search, $options: "i" } } : {})
            },
            page, size,
            options: {
                populate: [{ path: "comment", populate: [{ path: "reply", populate: [{ path: "reply" }] }] }]
            }
        });
        return posts;
    }
    async createPost({ availability, tags, files = [], content }, user) {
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
        const folderId = (0, node_crypto_1.randomUUID)();
        let attachments = [];
        if (files?.length) {
            attachments = await this.s3.uploadAssets({
                files: files,
                path: `Post/${folderId}`
            });
        }
        const post = await this.postRepository.createOne({
            data: {
                createdBy: user._id,
                content: content,
                attachments,
                folderId,
                availability,
                tags: mentions
            }
        });
        if (!post) {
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
                        message: `${user.username} mentioned you in his post`,
                        postId: post._id
                    })
                }
            });
        }
        return post.toJSON();
    }
    async updatePost({ postId }, { availability, content, tags, files = [], removeFiles = [], removeTags = [] }, user) {
        const post = await this.postRepository.findOne({
            filter: { _id: postId, createdBy: user._id }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to find matching post");
        }
        if (!post.content && !content && !files?.length && post.attachments?.length == removeFiles.length) {
            throw new exceptions_1.BadRequestException("We cannot leave empty post");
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
                mentions.push((0, objectId_1.toObjectId)(tag));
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
        const updatePost = await this.postRepository.findOneAndUpdate({
            filter: {
                _id: postId,
                createdBy: user._id
            },
            update: [
                {
                    $set: {
                        content: content || post.content,
                        availability: Number(availability) || post.availability,
                        updatedBy: user._id,
                        attachments: {
                            $setUnion: [
                                {
                                    $setDifference: [
                                        "$attachments",
                                        removeFiles,
                                    ],
                                    attachments
                                }
                            ]
                        },
                        tags: {
                            $setUnion: [
                                {
                                    $setDifference: [
                                        "$tags",
                                        removeTags.map(ele => { return (0, objectId_1.toObjectId)(ele); }),
                                    ]
                                },
                                mentions
                            ]
                        }
                    }
                }
            ]
        });
        if (!updatePost) {
            if (attachments.length) {
                await this.s3.deleteAssets({
                    Keys: attachments.map(ele => { return { Key: ele }; })
                });
            }
            throw new exceptions_1.BadRequestException("Fail");
        }
        if (removeFiles.length) {
            await this.s3.deleteAssets({
                Keys: removeFiles.map(ele => { return { Key: ele }; })
            });
        }
        if (FCM_Token.length) {
            await this.notfication.sendNotfications({
                tokens: FCM_Token,
                data: {
                    title: "Post mention",
                    body: JSON.stringify({
                        message: `${user.username} mentioned you in his post`,
                        postId: post._id
                    })
                }
            });
        }
        return updatePost.toJSON();
    }
    async reactPost({ postId }, { react }, user) {
        const post = await this.postRepository.findOneAndUpdate({
            filter: {
                _id: postId,
                $or: (0, post_1.getAvailability)(user),
            },
            update: {
                ...(Number(react) > 0 ? { $addToSet: { likes: user._id } } : { $pull: { likes: user._id } })
            }
        });
        if (!post) {
            throw new exceptions_1.NotFoundException("Fail to Find matching post");
        }
        return post.toJSON();
    }
}
exports.PostService = PostService;
exports.postService = new PostService();
