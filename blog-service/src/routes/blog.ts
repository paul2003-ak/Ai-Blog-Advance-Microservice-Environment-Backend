import express from "express"
import { addcomment, deleteComment, getAllBlogs, getAllcomments, getBlogById, getSavedBlog, saveblog } from "../controllers/blog.js";
import { isAuth } from "../middleware/isAuth.js";

const router=express.Router();

router.get('/blogs/all',getAllBlogs)
router.get('/blog/:id',getBlogById)

router.post('/comment/:id',isAuth,addcomment)
router.get('/comment/all/:id',getAllcomments)
router.delete('/comment/delete/:commentid',isAuth,deleteComment)


router.post('/saveblog/:blogid',isAuth,saveblog)
router.get('/get/savedblogs',isAuth,getSavedBlog)


export default router;