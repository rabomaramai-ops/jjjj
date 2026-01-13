/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    images: {
        unoptimized: true, // Useful for static export or simplified migration
    },
    sassOptions: {
        includePaths: ['./src/css'],
    },
};

export default nextConfig;
