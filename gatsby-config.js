const path = require("path");
require("dotenv").config();
const fs = require("fs");
const matter = require("gray-matter");

// Handle missing site-data.md gracefully
let removeFromSitemap = [];
try {
  const siteDataPath = "./src/pages/site-data.md";
  if (fs.existsSync(siteDataPath)) {
    removeFromSitemap = matter(fs.readFileSync(siteDataPath, "utf8")).data.sitemap || [];
  }
} catch (e) {
  console.warn("Warning: Could not read site-data.md, using defaults");
}

module.exports = {
  siteMetadata: {
    siteURL: process.env.URL,
    siteUrl: process.env.URL,
  },
  plugins: [
    {
      // keep as first gatsby-source-filesystem plugin for gatsby image support
      resolve: "gatsby-source-filesystem",
      options: {
        path: `${__dirname}/static/img`,
        name: "uploads",
      },
    },
    {
      resolve: "gatsby-source-filesystem",
      options: {
        path: `${__dirname}/src/pages`,
        name: "pages",
      },
    },
    {
      resolve: "gatsby-source-filesystem",
      options: {
        path: `${__dirname}/src/posts`,
        name: "posts",
      },
    },
    "gatsby-plugin-image",
    "gatsby-plugin-sharp",
    "gatsby-transformer-sharp",
    {
      resolve: "gatsby-transformer-remark",
      options: {
        plugins: [
          {
            resolve: "gatsby-remark-images",
            options: {
              maxWidth: 2048,
            },
          },
          {
            resolve: "gatsby-remark-copy-linked-files",
            options: {
              destinationDir: "static",
            },
          },
        ],
      },
    },
    {
      resolve: `gatsby-plugin-mdx`,
      options: {
        extensions: [`.mdx`, `.md`],
        gatsbyRemarkPlugins: [
          {
            resolve: `gatsby-remark-images`,
            options: {
              maxWidth: 2048,
            },
          },
        ],
      },
    },
    {
      resolve: `gatsby-plugin-sitemap`,
      options: {
        excludes: removeFromSitemap,
      },
    },
    {
      resolve: "gatsby-plugin-decap-cms",
      options: {
        manualInit: true,
        modulePath: `${__dirname}/src/cms/cms.js`,
      },
    },
    {
      resolve: "gatsby-plugin-sass",
      options: {
        sassOptions: {
          silenceDeprecations: ["legacy-js-api"],
        },
      },
    },
  ],
};
