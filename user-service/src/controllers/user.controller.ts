import type { Request, Response } from "express";
import usermodel from "../model/user.model.js";
import jwt from "jsonwebtoken"
import type { AuthenticateUser } from "../middleware/auth.js";
import getBuffer from "../utils/datauri.js";
import { v2 as cloudinary } from 'cloudinary';
import { oauth2Client } from "../utils/GoogleConfig.js";
import axios from "axios";



export const loginuser=async(req:Request,res:Response)=>{
    try {

        const {code} = req.body;
        if(!code){
            return res.status(400).json({message:"code is required"})
        }

        const googleresponse=await oauth2Client.getToken(code);
        oauth2Client.setCredentials(googleresponse.tokens);

        const userRes=await axios.get(`https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${googleresponse.tokens.access_token}`);

        const {email,name,picture}=userRes.data;
        let user;
        user=await usermodel.findOne({email});

        if(!user){
            user=await usermodel.create({
                name,
                email,
                image:picture,
            })
        }

        const token=jwt.sign({user},process.env.JWT_SECRET as string ,{
            expiresIn:"5d"
        });
        res.status(200).json({
            message:"user logged in successfully",
            user,token})
    } catch (error:any) {
        console.log(error)
        return res.status(500).json({message:error.message})
    }
}

export const myprofile=async(req:AuthenticateUser,res:Response)=>{
    try {
        const curruser=req.user;
        res.status(200).json({curruser})
    } catch (error) {
        console.log(error)
        return res.status(500).json({message:"get my profile failed"})
    }
}

export const getANotherUserProfile=async(req:Request,res:Response)=>{
    try {
        const user=await usermodel.findById(req.params.id);
        if(!user){
            return res.status(404).json({message:"user not found"})
        }
        res.status(200).json(user)
    } catch (error) {
        console.log(error)
        return res.status(500).json({message:"get another user profile failed"})
    }
}

export const updateuser=async(req:AuthenticateUser,res:Response)=>{
    try {
        const {name,instagram,facebook,linkedin,bio}=req.body;
        if(!req.user){
            return res.status(404).json({message:"user not found"})
        }
        const curruser=req.user;

        const user=await usermodel.findByIdAndUpdate(curruser._id,{
            name,
            instagram,
            facebook,
            linkedin,
            bio
        },{new:true})

        //create new token
        const token=jwt.sign({user},process.env.JWT_SECRET as string ,{
            expiresIn:"5d"
        });

        res.status(200).json({
            message:"user updated successfully",
            user,
            token  
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({message:"update user failed"})
    
    }
}


export const updateProfileimage=async(req:AuthenticateUser,res:Response)=>{
    try {
        const file=req.file;

        if(!file){
            return res.status(404).json({message:"file not found"})  
        }

        const fileBuffet=getBuffer(file);

        if(!fileBuffet || !fileBuffet.content){
            return res.status(404).json({message:"fileBuffer not found"})  
        }

        const cloud=await cloudinary.uploader.upload(fileBuffet.content,{
            folder:"Aiblogs"
        })

        const user=await usermodel.findByIdAndUpdate(req.user?._id,{
            image:cloud.secure_url
        },{new:true})

        //create new token
        const token=jwt.sign({user},process.env.JWT_SECRET as string ,{
            expiresIn:"5d"
        });

        res.status(200).json({
            message:"image updated successfully",
            user,
            token
        })

    } catch (error) {
        
    }
}