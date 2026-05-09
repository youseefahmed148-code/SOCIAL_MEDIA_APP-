"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PostRepository = void 0;
const model_1 = require("../model");
const base_rwpository_1 = require("./base.rwpository");
class PostRepository extends base_rwpository_1.DatabaseRepository {
    constructor() {
        super(model_1.PostModel);
    }
}
exports.PostRepository = PostRepository;
