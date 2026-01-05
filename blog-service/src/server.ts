import expres from "express"
import blogroutes from './routes/blog.js'
import dotenv from "dotenv"
import {createClient} from 'redis'
import { startcacheConsumer } from "./utils/consumer.js"
import cors from "cors"

dotenv.config()

const app=expres()
app.use(expres.json())
app.use(cors())
startcacheConsumer();

const PORT=process.env.PORT

export const redisClient=createClient({
    url:process.env.REDIS_URL as string
});
redisClient.connect().then(( )=>{
    console.log("Connected to Redis")
}).catch((err)=>{
    console.log(err)
})
 

app.use("/api/v2",blogroutes)

app.listen(PORT,()=>{
    console.log(`server is running on port ${PORT}`)
})