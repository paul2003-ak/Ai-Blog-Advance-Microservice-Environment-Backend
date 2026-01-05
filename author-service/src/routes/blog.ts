import express from "express"
import { isAuth } from "../middleware/isAuth.js";
import uploadfile from "../middleware/multer.js";
import { AiContentResponse, AiDescriptionResponse, AiTitleResponse, createblog, deleteblog, updateblog } from "../controller/blog.controller.js";

const router = express.Router();


router.post('/blog/new',isAuth,uploadfile,createblog)
router.post('/blog/update/:id',isAuth,uploadfile,updateblog)
router.delete('/blog/delete/:id',isAuth,deleteblog)
router.post('/Ai/title',AiTitleResponse)
router.post('/Ai/description',AiDescriptionResponse)
router.post('/Ai/content',AiContentResponse)

export default router