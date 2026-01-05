import mongoose from "mongoose"
import dotenv from "dotenv"
dotenv.config()

const conectDb= async () : Promise<void> =>{
  try {
      await mongoose.connect(process.env.MONGO_URI as string ,{
        dbName:"Blog"
      })
      console.log("connected to db")
  } catch (error) {
      console.log(error)
  }
}
export default conectDb