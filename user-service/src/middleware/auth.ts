import type { NextFunction, Request, Response } from "express"
import jwt, { type JwtPayload } from "jsonwebtoken"
import type { IUser } from "../model/user.model.js";

export interface AuthenticateUser extends Request{
    user? : IUser | null
}

export const isAuth=async(req:AuthenticateUser,res:Response,next:NextFunction):Promise<void>=>{
    try {
        const auth=req.headers.authorization as string;
        if(!auth || !auth.startsWith("Bearer")){
            res.status(401).json({message:"Plz Login"})
            return;
        }

        const token=auth.split(" ")[1];
        console.log("backend token",token)

        if (!token) {
            res.status(403).json({ message: "Unauthorized" });
            return;
        }

        const decoded=jwt.verify(token, process.env.JWT_SECRET as string) as JwtPayload;
        console.log("decoded",decoded)
        
        if(!decoded || !decoded.user){
            res.status(401).json({message:"Plz Login"})
            return;
        }

        req.user=decoded.user;
        next();
    } catch (error) {
        res.status(401).json({message:"Unauthorized"})
        console.log("is auth error",error)
    }
}