import { env } from '$env/dynamic/private';

export const brandingUploadPath = env.BRANDING_UPLOAD_PATH || '/var/www/html/branding';
