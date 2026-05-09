"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CommentRepository = void 0;
const model_1 = require("../model");
const base_rwpository_1 = require("./base.rwpository");
class CommentRepository extends base_rwpository_1.DatabaseRepository {
    constructor() {
        super(model_1.CommentModel);
    }
}
exports.CommentRepository = CommentRepository;
