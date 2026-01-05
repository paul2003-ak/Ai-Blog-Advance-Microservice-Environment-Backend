import { raw, type Request, type Response } from "express";
import getBuffer from "../utils/datauri.js";
import { v2 as cloudinary } from 'cloudinary';
import { sql } from "../utils/db.js";
import type { AuthenticateUser } from "../middleware/isAuth.js";
import { invalidateCache } from "../utils/rabbitmq.js";
import { GoogleGenAI } from "@google/genai";
import {GoogleGenerativeAI} from "@google/generative-ai"



export const createblog = async (req: AuthenticateUser, res: Response) => {
    try {
        const { title, description, blogcontent, category } = req.body;
        const user = req.user;
        if (!user) {
            return res.status(404).json({ message: "user not found" })
        }

        const file = req.file;

        if (!file) {
            return res.status(404).json({ message: "file not found" })
        }

        const fileBuffer = getBuffer(file);

        if (!fileBuffer || !fileBuffer.content) {
            return res.status(404).json({ message: "file not found" })
        }

        const cloud = await cloudinary.uploader.upload(fileBuffer.content, {
            folder: "Aiblogs"
        })

        const result = await sql`
        INSERT INTO blogs(title , description ,image, blogcontent , category , author)
        VALUES
        (${title} , ${description} , ${cloud.secure_url} , ${blogcontent} , ${category},${user._id} )
        RETURNING *
        `
        //invalidate cache
        await invalidateCache([`blogs:*`]);

        res.json({
            message: "blog created",
            blog: result[0]
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Create Blog error", error })
    }
}

export const updateblog = async (req: AuthenticateUser, res: Response) => {
    try {
        const { id } = req.params;
        const { title, description, blogcontent, category } = req.body;

        const file = req.file;

        const blog = await sql`
        SELECT * FROM blogs WHERE id=${id}
        `;

        // ✅ grab the first row
        const existingBlog = blog[0];

        // ✅ TS now knows existingBlog can be undefined, and we handle it
        if (!existingBlog) {
            return res.status(404).json({ message: "blog not found" });
        }

        if (existingBlog.author !== req.user?._id) {
            return res.status(403).json({ message: "you are not authorized to update this blog" })
        }

        let imageurl = existingBlog.image;

        if (file) {
            const fileBuffer = getBuffer(file);
            if (!fileBuffer || !fileBuffer.content) {
                return res.status(404).json({ message: "failed in file Buffer" })
            }

            const cloud = await cloudinary.uploader.upload(fileBuffer.content, {
                folder: "Aiblogs"
            })
            imageurl = cloud.secure_url;
        }

        const updatedblog = await sql`
        UPDATE blogs SET title=${title || existingBlog.title} , description=${description || existingBlog.description} , image=${imageurl} , blogcontent=${blogcontent || existingBlog.blogcontent} , category=${category || existingBlog.category} WHERE id=${id}
        RETURNING *
        `;

        //invalidate cache
        await invalidateCache([
            `blogs:*`,
            `blog:${id}` // single blog cache
        ]);

        res.json({
            message: "blog updated",
            blog: updatedblog[0]
        })

    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "Update Blog error", error })

    }
}

export const deleteblog = async (req: AuthenticateUser, res: Response) => {
    try {
        const { id } = req.params;
        const blog = await sql`
        SELECT * FROM blogs WHERE id=${id}
        `;
        const existingBlog = blog[0];
        if (!existingBlog) {
            return res.status(404).json({ message: "blog not found" })
        }
        if (existingBlog.author !== req.user?._id) {
            return res.status(403).json({ message: "you are not authorized to delete this blog" })
        }

        //first delete from saved blog also
        await sql`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            
        DELETE FROM savedblogs WHERE blogid=${id}
        `;

        await sql`
        DELETE FROM blogs WHERE id=${id}
        `;

        //invalidate cache
        await invalidateCache([
            `blogs:*`,
            `blog:${id}` // single blog cache
        ]);

        res.json({
            message: "blog deleted"
        })
    } catch (error) {

    }
}


//here used gen Ai 
export const AiTitleResponse = async (req: Request, res: Response) => {
    try {
        const { text } = req.body;
        if (!text) {
            return res.status(400).json({ message: "Text is required" })
        }

        const prompt = `Correct the grammar of the following blog title and return only the corrected
title without any additional text, formatting, or symbols: "${text}"`;

        let result;
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

        const main = async () => {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
            });
            let rawtext = response.text;

            if (!rawtext) {
                return res.status(500).json({ message: "AI title generation failed" })
            }

            result = rawtext.replace(/(^["'])|(["']$)/g, ""); //removing extra quotes if added by AI
        }
        await main();

        res.status(200).json(result);
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "AI title generation failed" })
    }
}

//use gen Ai
export const AiDescriptionResponse = async (req: Request, res: Response) => {
    try {
        const { title, description } = req.body;
        if (!title) {
            return res.status(400).json({ message: "Title is required" })
        }

        const prompt = description === "" ? `Generate only one short blog description based on
this title: "${title}". Your response must be only one sentence, strictly under 30 words, with no options, no
greetings, and no extra text. Do not explain. Do not say 'here is'. Just return the description only.`
            :
            `Fix the
grammar in the following blog description and return only the corrected sentence. Do not add anything else:
"${description}"`;

        let result;
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY as string });

        const main = async () => {
            const response = await ai.models.generateContent({
                model: "gemini-2.5-flash",
                contents: prompt,
            });
            let rawtext = response.text;

            if (!rawtext) {
                return res.status(500).json({ message: "AI title generation failed" })
            }

            result = rawtext.replace(/(^["'])|(["']$)/g, ""); //removing extra quotes if added by AI
        }
        await main();

        res.status(200).json(result);
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "AI title generation failed" })
    }
}

//use Generative Ai 
export const AiContentResponse = async (req: Request, res: Response) => {
    try {
         const prompt = ` You will act as a grammar correction engine. I will provide you with blog content
in rich HTML format (from Jodit Editor). Do not generate or rewrite the content with new ideas. Only correct
grammatical, punctuation, and spelling errors while preserving all HTML tags and formatting. Maintain inline styles,
image tags, line breaks, and structural tags exactly as they are. Return the full corrected HTML string as output. `;

        const { blog } = req.body;
        if (!blog) {
            return res.status(400).json({ message: "Blog content is required" })
        }

        const fullmessage=`${prompt}\n\n${blog}`;

        const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY as string)
        const model=ai.getGenerativeModel({model:"gemini-2.5-flash"})

        const result=await model.generateContent({
            contents:[
                {
                    role:"user",
                    parts:[{
                        text:fullmessage,
                    }]
                }
            ]
        })

        const responsetext=await result.response.text();

        const CleanHtml= responsetext.replace(/(^["'])|(["']$)/g, "")
        .replace(/^(html|```html|```)\n?/i,"")
        .replace(/```$/i,"")
        .trim(); //removing extra quotes if added by AI

        res.status(200).json({html:CleanHtml});
    } catch (error) {
        console.log(error)
        return res.status(500).json({ message: "AI content generation failed" })
    }
}