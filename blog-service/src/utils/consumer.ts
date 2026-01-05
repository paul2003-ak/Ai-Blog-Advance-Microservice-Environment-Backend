import amqp from 'amqplib';
import { redisClient } from '../server.js';
import { sql } from '../config/db.js';

interface CacheInvalidationMessage {
    action: string,
    keys: string[]
}

export const startcacheConsumer = async () => {
    try {
        const connection = await amqp.connect({
            protocol: 'amqp',
            hostname: process.env.RabbitMq_Host,
            port: process.env.RabbitMq_Port as unknown as number,
            username: process.env.RabbitMq_Username,
            password: process.env.RabbitMq_Password,
        })
        const channel = await connection.createChannel();

        const queueName = "cahce-invelidation";
        await channel.assertQueue(queueName, { durable: true });

        console.log("Blog service Cache Consumer Started")

        channel.consume(queueName, async (msg) => {
            if (msg) {
                try {
                    const content = JSON.parse(msg.content.toString()) as CacheInvalidationMessage;
                    console.log("Blog service received cache invelidation message", content);

                    if (content.action === "invalidateCache") {
                        let shouldRebuildBlogsList = false;//ye kar raha hai ki agar blogs ki cache invalidate hui hai to usse rebuild karna hai

                        for (const pattern of content.keys) {//for example content.keys = ["blogs:*"] or [blog:${id}] or both
                            const keys = await redisClient.keys(pattern);

                            if (keys.length > 0) {
                                await redisClient.del(keys);//delete all keys matching the pattern
                                console.log(`Blog service invalidated ${keys.length} cache keys for pattern ${pattern}`);

                                //sirf jo jo "blogs:*"" a raha hai sirf usko hi rebuild karna hai
                                //blog:{id} wala nahi karna hai usko sirf delete kar dena hai
                                if (pattern === "blogs:*" || pattern.startsWith("blogs:")) {
                                    shouldRebuildBlogsList = true;
                                }
                                if (shouldRebuildBlogsList) {
                                    const searchQuery = ""
                                    const category = ""
                                    const cachekey = `blogs:${searchQuery}:${category}`;
                                    const blogs = await sql`SELECT * FROM blogs ORDER BY created_at DESC`;

                                    await redisClient.set(cachekey, JSON.stringify(blogs), { EX: 3600 });
                                    console.log(`Cache rebuilt cache for key ${cachekey}`);
                                }
                                else{
                                    console.log("failed")
                                }
                            }
                        }
                    }
                    //helps to restart
                    channel.ack(msg);
                } catch (error) {
                    console.error("Error processing cache invalidation message:", error);
                    channel.nack(msg, false, true); //requeue the message
                }
            }
        });
    } catch (error) {
        console.error("Failed to start rabbitmq consumer", error);
    }
}