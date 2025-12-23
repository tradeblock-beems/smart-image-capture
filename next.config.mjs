/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ensure static files are served correctly in production
  output: 'standalone',

  // Configure webpack to handle TFJS model files properly
  webpack: (config, { isServer }) => {
    // Allow serving large model files
    config.module.rules.push({
      test: /\.(bin|json)$/,
      type: 'asset/resource',
    });

    return config;
  },

  // Ensure proper headers for TFJS model files
  async headers() {
    return [
      {
        source: '/models/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          {
            key: 'Access-Control-Allow-Origin',
            value: '*',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
