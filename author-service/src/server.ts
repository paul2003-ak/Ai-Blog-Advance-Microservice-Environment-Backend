import express from "express"
import dotenv from "dotenv"
import { sql } from "./utils/db.js"
import blogroute from './routes/blog.js'
import { v2 as cloudinary } from 'cloudinary';
import { connectRabbitMQ } from "./utils/rabbitmq.js";
import cors from "cors"


dotenv.config()
const PORT = process.env.PORT

// ✅ Configure once globally
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
});


const app = express()
app.use(express.json())
app.use(cors())

//rabbit Mq connection 
connectRabbitMQ()

app.use(express.json())
app.use('/blog/v1', blogroute)

async function initdb() {
    try {
        await sql`
        CREATE TABLE IF NOT EXISTS blogs(
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description VARCHAR(255) NOT NULL,
        blogcontent TEXT NOT NULL,
        image VARCHAR(255) NOT NULL,
        category VARCHAR(255) NOT NULL,
        author VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        `;

        await sql`
        CREATE TABLE IF NOT EXISTS comments(
        id SERIAL PRIMARY KEY,
        comment VARCHAR(255) NOT NULL,
        userid VARCHAR(255) NOT NULL,
        username VARCHAR(255) NOT NULL,
        blogid VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        `;

        await sql`
        CREATE TABLE IF NOT EXISTS savedblogs(
        id SERIAL PRIMARY KEY,
        userid VARCHAR(255) NOT NULL,
        blogid VARCHAR(255) NOT NULL, 
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        `;

        console.log("database initialise succesfully");
    } catch (error) {
        console.log("init db error ", error);
    }
}


initdb().then(() => {
    app.listen(PORT, () => {
        console.log(`server is runnig on ${PORT}`);
    })
})
