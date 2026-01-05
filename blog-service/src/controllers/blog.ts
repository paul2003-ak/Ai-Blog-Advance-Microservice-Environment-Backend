import type { Request, Response } from "express";
import { sql } from "../config/db.js";
import axios from "axios";
import { redisClient } from "../server.js";
import type { AuthenticateUser } from "../middleware/isAuth.js";

export const getAllBlogs = async (req: Request, res: Response) => {
    try {

        const { searchQuery = "", category = "" } = req.query;
        //localhost:3002/api/v2/blogs/all?searchQuery=Blog 3&category=category1

        const Cachekey = `blogs:${searchQuery}:${category}`;
        const cache = await redisClient.get(Cachekey);

        if (cache) {
            console.log("Blogs fetched from cache")
            return res.status(200).json({
                success: true,
                blogs: JSON.parse(cache),
                message: "Blogs fetched from cache"
            })
        }

        let blogs

        if (searchQuery && category) {
            blogs = await sql`SELECT * FROM blogs WHERE (title ILIKE ${"%" + searchQuery + "%"}
        OR description ILIKE ${"%" + searchQuery + "%"})
        AND category = ${category}
        ORDER BY created_at DESC`;
        }
        else if (searchQuery) {
            blogs = await sql`SELECT * FROM blogs WHERE (title ILIKE ${"%" + searchQuery + "%"}
        OR description ILIKE ${"%" + searchQuery + "%"})
        ORDER BY created_at DESC`;
        }
        else if (category) {
            blogs = await sql`SELECT * FROM blogs WHERE category ILIKE ${"%" + category + "%"}
       ORDER BY created_at DESC`;
        }
        else {
            blogs = await sql`SELECT * FROM blogs ORDER BY created_at DESC`;
        }

        if (blogs.length === 0) {
            return res.status(200).json({
                success: true,
                blogs: [],
                message: "No blogs found",
            });
        }

        console.log("Fetch from DB")
        //set the data into redis 
        await redisClient.set(Cachekey, JSON.stringify(blogs), { EX: 3600 });

        res.status(200).json({
            success: true,
            blogs
        })
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch blogs",
            error
        })
    }
}

export const getBlogById = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;
       
        const cacheKey = `blog:${id}`;
        const cache = await redisClient.get(cacheKey);

        if(cache){
        console.log("Blog fetched from cache");
        const parsed = JSON.parse(cache);
        return res.status(200).json({
            success:true,
            blog:parsed.blog,
            author:parsed.author
        });
        }

        const blog = await sql`
      SELECT * FROM blogs WHERE id = ${id}
    `;

        if (blog.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Blog not found",
            });
        }

        const result = await axios.get(
            `${process.env.USER_SERVICE}/api/v1/another/${blog[0]?.author}`
        );
        
        if(result.data.message==="user not found"){
            return res.status(404).json({
                success: false,
                message: "Author not found",
            });
        }

        console.log("Fetch blog from DB");
        // Set the data into Redis
        await redisClient.set(cacheKey, JSON.stringify({ blog: blog[0], author: result.data }), { EX: 3600 });

        res.status(200).json({
            success: true,
            blog: blog[0],
            author: result.data,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: "Failed to fetch blog",
            error,
        });
    }
};


export const addcomment=async(req:AuthenticateUser,res:Response)=>{ 
    try {
        const {id}=req.params;
        const {comment}=req.body;

        await sql`
        INSERT INTO comments(comment,userid,username,blogid)
        VALUES (${comment},${req.user?._id},${req.user?.name},${id})
        RETURNING *
        `;

        res.status(201).json({
            success:true,
            message:"comment added successfully"
        })

    } catch (error) {
        
    }
}

export const getAllcomments=async(req:Request,res:Response)=>{
    try {
        const {id}=req.params;
        const comments=await sql`
        SELECT * FROM comments WHERE blogid=${id} ORDER BY created_at DESC
        `;

        res.status(200).json({
            success:true,
            comments
        })
    } catch (error) {
        
    }
}

export const deleteComment=async(req:AuthenticateUser,res:Response)=>{
    try {
        const {commentid}=req.params;
        const user=req.user;

        const comment=await sql`
        SELECT * FROM comments WHERE id=${commentid} 
        `;

        if(comment[0]?.userid !== user?._id){
            return res.status(401).json({
                success:false,
                message:"you are not authorized to delete this comment"
            })
        }

        await sql`
        DELETE FROM comments WHERE id=${commentid}
        `; 
        res.status(200).json({
            success:true,
            message:"comment deleted successfully"
        })

    } catch (error) {
        
    }
}


//Blog Save Controller
export const saveblog=async(req:AuthenticateUser,res:Response)=>{
    try {
        const {blogid}=req.params;
        const UserId=req.user?._id;

        if(!blogid || !UserId){
            return res.status(400).json({
                success:false,
                message:"Missing Blog or UserId"
            })
        }


        const existing=await sql`
        SELECT * FROM savedblogs WHERE userid=${UserId} AND blogid=${blogid}
        `;

        if(existing.length === 0){//matlab ye id se koi blog save nahi hai 
            await sql`
            INSERT INTO savedblogs(userid,blogid)
            VALUES (${UserId},${blogid})
            RETURNING *
            `

             res.status(201).json({
            success:true,
            message:"Blog saved successfully"
            })
        }else{
            //if its is already save do this as unsave 
            await sql`
            DELETE from savedblogs WHERE userid=${UserId} AND blogid=${blogid}
            `
            res.status(201).json({
            success:true,
            message:"Blog unsaved successfully"
            })
        }

    } catch (error) {
        console.log(error)
        res.status(500).json({
            success:false,
            message:"Internal Server Error"
        })
    }
}

export const getSavedBlog=async(req:AuthenticateUser,res:Response)=>{
    try {
        const blogs=await sql`
        SELECT * FROM savedblogs WHERE userid=${req.user?._id}
        `;

        res.status(200).json({
            success:true,
            blogs
        })
    } catch (error) {
        console.log(error)
    }
}