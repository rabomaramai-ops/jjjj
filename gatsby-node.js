const _ = require("lodash");
const path = require("path");
const GithubSlugger = require("github-slugger").default || require("github-slugger");
const slugger = new GithubSlugger();
const { createFilePath } = require(`gatsby-source-filesystem`);

// Try to load sharp for image processing
let sharp;
try {
  sharp = require("sharp");
} catch (e) {
  console.warn("Sharp not available, image optimization disabled");
}

exports.createPages = async ({ actions, graphql }) => {
  const { createPage } = actions;

  const result = await graphql(`
    {
      pages: allMarkdownRemark(filter: { frontmatter: { templateKey: { in: ["default-page", "index-page", "about-page"] } } }) {
        nodes {
          id
          fields {
            slug
          }
          frontmatter {
            templateKey
            title
            static
          }
        }
      }
      categories: allMarkdownRemark(filter: { frontmatter: { templateKey: { eq: "category-page" } } }) {
        nodes {
          id
          fields {
            slug
          }
          frontmatter {
            id
          }
        }
      }
      categoriesCount: allMdx {
        group(field: { frontmatter: { category: SELECT } }) {
          category: fieldValue
          totalCount
        }
      }
      authors: allMarkdownRemark(filter: { frontmatter: { templateKey: { eq: "author-page" } } }) {
        nodes {
          id
          fields {
            slug
          }
          frontmatter {
            id
          }
        }
      }
      authorsCount: allMdx {
        group(field: { frontmatter: { author: SELECT } }) {
          author: fieldValue
          totalCount
        }
      }
      posts: allMdx {
        nodes {
          id
          body
          internal {
            contentFilePath
          }
          fields {
            slug
          }
          frontmatter {
            title
            category
            beforebody
            afterbody
            featuredimage {
              base
              name
            }
            sidebar {
              image {
                base
                name
              }
            }
            products {
              name
              image {
                base
                name
              }
            }
          }
        }
      }
      siteSettings: markdownRemark(frontmatter: { templateKey: { eq: "site-data" } }) {
        frontmatter {
          linkType
        }
      }
    }
  `);

  if (result.errors) {
    result.errors.forEach((e) => console.error(e.toString()));
    return Promise.reject(result.errors);
  }

  const posts = result.data.posts.nodes;
  const pages = result.data.pages.nodes;
  const categories = result.data.categories.nodes;
  const categoriesCount = result.data.categoriesCount.group;
  const authors = result.data.authors.nodes;
  const authorsCount = result.data.authorsCount.group;

  const allImages = [];

  const createID = (name) => {
    slugger.reset();
    return slugger.slug(name);
  };

  const createImages = async (match, type, options, mobile = false) => {
    if (!sharp) return; // Skip if sharp not available
    const name = match.split("/").filter(Boolean).pop();
    const lastDot = name.lastIndexOf(".");
    const fileName = name.substring(0, lastDot);
    const newPath = mobile ? `./static/image/${type}/${fileName}-m.webp` : `./static/image/${type}/${fileName}.webp`;
    if (!allImages.includes(newPath)) {
      allImages.push(newPath);
      try {
        const stream = sharp(match);
        await stream.resize(options).webp({ quality: 100 }).toFile(newPath);
      } catch (e) {
        console.warn(`Could not process image: ${match}`);
      }
    }
  };

  const createCategories = () => {
    categories.forEach((category) => {
      const id = category.id;
      const categoryID = category.frontmatter.id;
      const slug = category.fields.slug;
      const categoryCount = categoriesCount.find((categoryCount) => categoryCount.category === categoryID);
      const totalPosts = categoryCount && categoryCount.totalCount;
      const postsPerPage = 6;
      const numPages = totalPosts ? Math.ceil(totalPosts / postsPerPage) : 1;

      Array.from({ length: numPages }).forEach((_, i) => {
        createPage({
          path: i === 0 ? `${slug}/` : `${slug}/${i + 1}/`,
          component: path.resolve(`./src/templates/category-page.js`),
          context: {
            id,
            slug: slug,
            category: categoryID,
            limit: postsPerPage,
            skip: i * postsPerPage,
            numPages,
            currentPage: i + 1,
          },
        });
      });
    });
  };

  createCategories();

  const createAuthors = () => {
    authors.forEach((author) => {
      const id = author.id;
      const authorID = author.frontmatter.id;
      const slug = `/author${author.fields.slug}`;
      const authorCount = authorsCount.find((authorCount) => authorCount.author === authorID);
      const totalPosts = authorCount && authorCount.totalCount;
      const postsPerPage = 6;
      const numPages = totalPosts ? Math.ceil(totalPosts / postsPerPage) : 1;

      Array.from({ length: numPages }).forEach((_, i) => {
        createPage({
          path: i === 0 ? `${slug}/` : `${slug}/${i + 1}/`,
          component: path.resolve(`./src/templates/author-page.js`),
          context: {
            id,
            slug: slug,
            author: authorID,
            limit: postsPerPage,
            skip: i * postsPerPage,
            numPages,
            currentPage: i + 1,
          },
        });
      });
    });
  };

  createAuthors();

  const createPagesFromMarkdown = () => {
    pages.forEach((page) => {
      const id = page.id;
      const slug = page.fields.slug;
      const isStatic = page.frontmatter.static;
      const tempKey = page.frontmatter.templateKey === "about-page" || isStatic ? "default-page" : page.frontmatter.templateKey;

      createPage({
        path: slug === "/" ? slug : `${slug}/`,
        component: path.resolve(`src/templates/${tempKey}.js`),
        context: {
          id,
        },
      });
    });
  };

  createPagesFromMarkdown();

  // Blog post template with MDX
  const blogPostTemplate = path.resolve(`src/templates/blog-post.js`);

  const createPosts = () => {
    posts.forEach((post) => {
      const id = post.id;
      const slug = post.fields.slug;

      try {
        if (post.frontmatter.featuredimage) {
          const match = `./static/img/${post.frontmatter.featuredimage.base}`;
          createImages(match, "category", { width: 348 });
          createImages(match, "front-first", { width: 675 });
          createImages(match, "front-right", { width: 195 });
          createImages(match, "latest", { width: 385 });
          createImages(match, "post-first", { width: 868 });
          createImages(match, "post-first", { width: 450 }, true);
          createImages(match, "post-latest", { width: 230 });
        }
      } catch (e) {
        console.warn(`Featured Image not found for post ${slug}`);
      }

      const sidebar = post.frontmatter.sidebar;
      if (sidebar !== null && sidebar?.image !== null) {
        const match = `./static/img/${sidebar.image.base}`;
        createImages(match, "sidebar", { width: 230, height: 150, fit: "inside" });
      }

      const products = post.frontmatter.products;
      if (products !== null) {
        products.forEach((item) => {
          if (item.image !== null) {
            const match = `./static/img/${item.image.base}`;
            createImages(match, "post", { width: 800, fit: "inside" });
            createImages(match, "table", { width: 110 });
            createImages(match, "table", { width: 220 }, true);
          }
        });
      }

      // Build TOC data
      const tocData = [];
      if (products !== null) {
        products.forEach((item) => {
          tocData.push({
            title: item.name,
            heading: "3",
            id: createID(item.name),
          });
        });
      }

      createPage({
        path: `${slug}/`,
        component: `${blogPostTemplate}?__contentFilePath=${post.internal.contentFilePath}`,
        context: {
          id,
          toc: tocData,
        },
      });
    });
  };

  createPosts();
};

exports.onCreateNode = ({ node, getNode, actions, getNodes }) => {
  const { createNodeField } = actions;

  if (node.internal.type === `MarkdownRemark`) {
    const slug = !!node.frontmatter.slug ? `/${node.frontmatter.slug}` : createFilePath({ node, getNode, basePath: `src/pages`, trailingSlash: false });
    createNodeField({
      node,
      name: `slug`,
      value: slug,
    });
  }

  if (node.internal.type === "Mdx") {
    let slug = `/${node.frontmatter.slug}`;

    const siteDataNode = getNodes().find((_node) => !!_node.frontmatter && _node.frontmatter.templateKey === "site-data");
    const linkType = siteDataNode && !!siteDataNode.frontmatter.linkType;

    if (linkType) {
      const category = node.frontmatter.category;
      let categoryNode = getNodes().find((_node) => !!_node.frontmatter && _node.frontmatter.id === category);
      let categorySlug = categoryNode && categoryNode.fields && categoryNode.fields.slug;
      slug = !!categorySlug ? `${categorySlug + slug}` : slug;
    }

    createNodeField({
      node,
      name: "slug",
      value: slug,
    });
  }
};

exports.createSchemaCustomization = ({ actions: { createTypes } }) => {
  createTypes(`
  type Mdx implements Node @dontInfer {
    frontmatter: MdxFrontmatter
    fields: MdxFields
    body: String
    internal: Internal!
  }

  type MdxFields {
    slug: String
  }

  type MdxFrontmatter @dontInfer {
    templateKey: String
    title: String
    slug: String
    seoTitle: String
    seoDescription: String
    featuredimage: File @fileByRelativePath
    hidefeaturedimage: Boolean
    date: Date @dateformat
    moddate: Date @dateformat
    tableofcontent: Boolean
    author: String
    category: String
    rating: Boolean
    rcount: Int
    rvalue: Int
    beforebody: String
    afterbody: String
    products: [Product]
    sidebar: Sidebar
    faq: [Faq]
    table: ProductTable
    btnText: String
  }

  type Product {
    name: String
    seoName: String
    btnText: String
    body: String
    image: File @fileByRelativePath
    link: String
    pros: [String]
    cons: [String]
    specs: [Spec]
  }

  type Sidebar {
    stoc: [SidebarToC]
    stitle: String
    image: File @fileByRelativePath
    alink: String
    atext: String
  }

  type SidebarToC {
    level: Boolean
    name: String
  }
  
  type Spec {
    name: String
    value: String
  }

  type Faq {
    ques: String
    ans: String
  }

  type ProductTable {
    table: Boolean
    title: String
    headTitle: String
    seoTitle: String
    productColumns: [String]
  }

  type MarkdownRemark implements Node {
    frontmatter: MarkdownFrontmatter
  }

  type MarkdownFrontmatter {
    templateKey: String
    id: String
    slug: String
    categories: [HomeCategory]
    title: String
    description: String
    seoTitle: String
    seoDescription: String
    image: File @fileByRelativePath
    schema: String
    cookies: Cookies
    disqus: String
    facebook: String
    twitter: String
    youtube: String
    number: String
    topNav: [Nav]
    colors: Colors
    ads: Ads
    footerNav: [CategoryLink]
    logoSmall: File @fileByRelativePath
    logoLarge: File @fileByRelativePath
    faviconSmall: File @fileByRelativePath
    faviconLarge: File @fileByRelativePath
    linkType: Boolean
    static: Boolean
    nofollow: [String]
    noindex: [String]
    sitemap: [String]
  }

  type HomeCategory {
    title: String
    links: [CategoryLink]
  }

  type Cookies {
    enabled: Boolean
    message: String
  }

  type CategoryLink {
    title: String
    link: String
  }

  type Nav {
    title: String
    link: String
    child: [Nav]
  }

  type Colors {
    headerTextColor: String
  }

  type Ads {
    enableAds: Boolean
    disabledPostsAds: [String]
    adCodes: AdCodes
  }

  type AdCodes {
    afterToC: String 
    afterTitle: String 
    insideBody: String 
    sidebarSticky: String
    beforeAuthor: String
    stickyMobile: String
  }
`);
};
