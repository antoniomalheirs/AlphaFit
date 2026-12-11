// src/app/api/upload/image/route.ts
// Mobile-friendly image upload endpoint
// Accepts base64 or FormData and uploads to UploadThing

import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/authz";
import { logError, logInfo } from "@/lib/logger";
import { prisma } from "@/lib/prisma";
import { UTApi } from "uploadthing/server";

const utapi = new UTApi();
const MAX_FILE_BYTES = 4 * 1024 * 1024;
// 4 MiB base64 expands to about 5.34 MiB; leave room for JSON and multipart framing.
const MAX_REQUEST_BYTES = 6 * 1024 * 1024;
const MAX_BASE64_LENGTH = Math.ceil(MAX_FILE_BYTES / 3) * 4;

async function readBoundedBody(request: Request): Promise<ArrayBuffer | null> {
    const contentLength = request.headers.get("content-length");
    if (contentLength !== null) {
        const declaredLength = Number(contentLength);
        if (Number.isFinite(declaredLength) && declaredLength > MAX_REQUEST_BYTES) {
            return null;
        }
    }

    if (!request.body) return new ArrayBuffer(0);

    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            total += value.byteLength;
            if (total > MAX_REQUEST_BYTES) {
                await reader.cancel();
                return null;
            }

            chunks.push(value);
        }
    } finally {
        reader.releaseLock();
    }

    const body = new ArrayBuffer(total);
    const bodyView = new Uint8Array(body);
    let offset = 0;
    for (const chunk of chunks) {
        bodyView.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return body;
}

export async function POST(request: NextRequest) {
    try {
        // Auth check - supports both cookies (web) and Bearer tokens (mobile)
        let userId: string;
        try {
            const { user } = await requireUser();
            userId = user.id;
        } catch {
            return NextResponse.json(
                { error: "Unauthorized" },
                { status: 401 }
            );
        }

        const contentType = request.headers.get("content-type") || "";
        const requestBody = await readBoundedBody(request);
        if (requestBody === null) {
            return NextResponse.json(
                { error: "Request too large. Max 6MB." },
                { status: 413 }
            );
        }

        let file: File | null = null;
        let saveAsProfileImage = false;

        // Handle multipart form data (file upload)
        if (contentType.includes("multipart/form-data")) {
            const formData = await new Response(requestBody, {
                headers: { "content-type": contentType },
            }).formData();
            const uploaded = formData.get("file") || formData.get("image");
            saveAsProfileImage = formData.get("purpose") === "profile";

            if (uploaded instanceof File) {
                file = uploaded;
            }
        }
        // Handle JSON with base64 image
        else if (contentType.includes("application/json")) {
            let body: unknown;
            try {
                body = JSON.parse(new TextDecoder().decode(requestBody));
            } catch {
                return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
            }

            if (!body || typeof body !== "object") {
                return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
            }

            const bodyFields = body as Record<string, unknown>;
            const base64String = bodyFields.image ?? bodyFields.file ?? bodyFields.base64;

            if (typeof base64String !== "string" || !base64String) {
                return NextResponse.json(
                    { error: "No image provided" },
                    { status: 400 }
                );
            }

            // Extract base64 data (remove data:image/xxx;base64, prefix if present)
            const base64Data = base64String.includes("base64,")
                ? base64String.split("base64,")[1]
                : base64String;
            const normalizedBase64 = base64Data.replace(/\s/g, "");
            if (normalizedBase64.length > MAX_BASE64_LENGTH) {
                return NextResponse.json(
                    { error: "File too large. Max 4MB." },
                    { status: 413 }
                );
            }

            // Determine mime type
            let mimeType = "image/jpeg";
            if (base64String.includes("data:")) {
                const match = base64String.match(/data:([^;]+);/);
                if (match) mimeType = match[1];
            }

            // Convert base64 to buffer
            const buffer = Buffer.from(normalizedBase64, "base64");
            if (buffer.byteLength > MAX_FILE_BYTES) {
                return NextResponse.json(
                    { error: "File too large. Max 4MB." },
                    { status: 413 }
                );
            }

            // Get file extension
            const ext = mimeType.split("/")[1] || "jpg";
            const filename = `upload_${Date.now()}.${ext}`;

            // Create File object from buffer
            file = new File([buffer], filename, { type: mimeType });
        }

        if (!file) {
            return NextResponse.json(
                { error: "No valid image provided" },
                { status: 400 }
            );
        }

        // Validate file size (max 4MB)
        if (file.size > MAX_FILE_BYTES) {
            return NextResponse.json(
                { error: "File too large. Max 4MB." },
                { status: 400 }
            );
        }

        // Validate file type
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) {
            return NextResponse.json(
                { error: "Invalid file type. Only JPEG, PNG, WebP, GIF allowed." },
                { status: 400 }
            );
        }

        // Upload to UploadThing
        const uploadResult = await utapi.uploadFiles([file]);

        if (!uploadResult[0]?.data?.url) {
            return NextResponse.json(
                { error: "Upload failed" },
                { status: 500 }
            );
        }

        const uploadedImage = uploadResult[0].data;
        const url = uploadedImage.url;

        if (saveAsProfileImage) {
            try {
                const profile = await prisma.user.update({
                    where: { id: userId },
                    data: { image: url },
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        image: true,
                        emailVerified: true,
                        role: true,
                        isPro: true,
                        twoFactorEnabled: true,
                    },
                });

                logInfo("upload.profile_image.saved", { userId });
                return NextResponse.json({
                    success: true,
                    url,
                    key: uploadedImage.key,
                    profile,
                });
            } catch {
                await utapi.deleteFiles(uploadedImage.key).catch(() => undefined);
                logError("upload.profile_image.save_failed", { userId });
                return NextResponse.json(
                    { error: "Profile image could not be saved" },
                    { status: 500 }
                );
            }
        }

        logInfo("upload.image.success", { userId });

        return NextResponse.json({
            success: true,
            url,
            key: uploadedImage.key,
        });

    } catch {
        logError("upload.image.failed", { reason: "unexpected_error" });
        return NextResponse.json(
            { error: "Internal server error" },
            { status: 500 }
        );
    }
}

// CORS preflight
// CORS preflight
export async function OPTIONS(request: NextRequest) {
    const origin = request.headers.get("origin");
    // Allow production and localhost for development
    const allowedOrigins = ["https://perfalphihit.vercel.app", "http://localhost:3003"];

    // If origin is in allowed list, use it. Otherwise default to production.
    const allowOrigin = (origin && allowedOrigins.includes(origin)) ? origin : "https://perfalphihit.vercel.app";

    return new NextResponse(null, {
        status: 200,
        headers: {
            "Access-Control-Allow-Origin": allowOrigin,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type, Authorization",
        },
    });
}
