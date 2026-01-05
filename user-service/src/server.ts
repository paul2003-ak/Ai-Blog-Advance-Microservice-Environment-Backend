import express from "express"
import dotenv from "dotenv"
import conectDb from "./utils/db.js"
dotenv.config()
import userroute from './routes/user.route.js'
import { v2 as cloudinary } from 'cloudinary';
import cors from "cors"


const PORT=process.env.PORT
const app=express()
app.use(cors())

// ✅ Configure once globally
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});

conectDb();

app.use(express.json())
app.use("/api/v1",userroute)

app.listen(PORT,()=>{
    console.log(`server is running on port ${PORT}`)
})