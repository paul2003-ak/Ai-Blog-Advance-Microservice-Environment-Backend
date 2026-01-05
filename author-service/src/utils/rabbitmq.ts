import amqp from 'amqplib';

let channel: amqp.Channel;

export const connectRabbitMQ = async () => {
    try {
        const connection = await amqp.connect({
            protocol: 'amqp',
            hostname: process.env.RabbitMq_Host,
            port: process.env.RabbitMq_Port as unknown as number,
            username: process.env.RabbitMq_Username,
            password: process.env.RabbitMq_Password,
        })

        channel = await connection.createChannel();
        console.log("RabbitMQ connected successfully");
    } catch (error) {
        console.error("Failed to connect to RabbitMQ:", error);
    }
}


//send message to Queue
export const publishToQueue = async (queueName: string, message: any) => {
    if(!channel){
        console.error("RabbitMQ channel is not established");
        return;
    }
    await channel.assertQueue(queueName, { durable: true });
    channel.sendToQueue(queueName, Buffer.from(JSON.stringify(message)), { persistent: true });
}


export const invalidateCache = async (chacheKey: string[]) => {
    try {
        const message={
            action:"invalidateCache",
            keys:chacheKey
        }
        await publishToQueue("cahce-invelidation",message);
        console.log("cache invalidation job published to rabbitmq")
        
    } catch (error) {
        console.error("Failed to send invalidate cache message:", error);
    }
}