import express from "express"
import { getANotherUserProfile, loginuser, myprofile, updateProfileimage, updateuser } from "../controllers/user.controller.js";
import { isAuth } from "../middleware/auth.js";
import uploadfile from "../middleware/multer.js";

const router = express.Router();

router.post("/login", loginuser);
router.get("/me",isAuth, myprofile);
router.get("/another/:id", getANotherUserProfile);
router.post("/update",isAuth, updateuser);
router.post("/updateprofile",isAuth,uploadfile ,updateProfileimage);


export default router;
