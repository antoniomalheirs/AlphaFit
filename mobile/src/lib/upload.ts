import api from './api';
import { getSessionUserId, updateCachedUserProfile } from './sessionStore';

const MIME_BY_EXTENSION: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    gif: 'image/gif',
};

function createImageFormData(uri: string, purpose?: 'profile'): FormData {
    const path = uri.split('?')[0];
    const extension = path.match(/\.([a-z\d]{2,5})$/i)?.[1]?.toLowerCase() || 'jpg';
    const mimeType = MIME_BY_EXTENSION[extension] || 'image/jpeg';
    const form = new FormData();

    // React Native's FormData accepts this file descriptor and streams the local URI;
    // do not materialize the image as Base64 in JS memory.
    form.append('file', {
        uri,
        name: `alphafit-image-${Date.now()}.${extension}`,
        type: mimeType,
    } as unknown as Blob);
    if (purpose) form.append('purpose', purpose);

    return form;
}

type UploadedImage = {
    url: string;
    key?: string;
    profile?: Record<string, unknown>;
};

async function uploadImageFile(uri: string, purpose?: 'profile'): Promise<UploadedImage> {
    if (!uri) throw new Error('IMAGE_URI_REQUIRED');

    let response;
    try {
        response = await api.post('/upload/image', createImageFormData(uri, purpose), {
            timeout: 60_000,
        });
    } catch (error: any) {
        const status = error?.response?.status;
        if (status) throw new Error(`PROFILE_IMAGE_UPLOAD_HTTP_${status}`);
        throw new Error('PROFILE_IMAGE_UPLOAD_FAILED');
    }

    const payload = response.data?.data || response.data;
    const imageUrl = payload?.url;
    if (typeof imageUrl !== 'string' || !imageUrl) throw new Error('IMAGE_UPLOAD_RESPONSE_INVALID');

    return {
        url: imageUrl,
        key: typeof payload?.key === 'string' ? payload.key : undefined,
        profile: payload?.profile && typeof payload.profile === 'object'
            ? payload.profile as Record<string, unknown>
            : undefined,
    };
}

export type SavedProfileImage = {
    imageUrl: string;
    profile: Record<string, unknown>;
};

/** Uploads and saves the avatar in one authenticated request before updating local cache. */
export async function uploadProfileImage(uri: string): Promise<SavedProfileImage> {
    const uploaded = await uploadImageFile(uri, 'profile');
    const profile = uploaded.profile;
    if (profile?.image !== uploaded.url) {
        throw new Error('PROFILE_IMAGE_NOT_PERSISTED');
    }

    const ownerId = String(profile.id || await getSessionUserId() || '');
    if (ownerId) await updateCachedUserProfile(ownerId, profile);
    return { imageUrl: uploaded.url, profile };
}

/** Uploads an exercise or other image and returns its public URL. */
export async function uploadImage(uri: string): Promise<string | null> {
    try {
        const uploaded = await uploadImageFile(uri);
        return uploaded.url;
    } catch {
        return null;
    }
}
