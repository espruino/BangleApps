const { execFileSync } = require("child_process");
const { readFileSync } = require("fs");
const https = require("https");

function usage(){
  console.log(`Usage:`);
  console.log(`  [PR_NUM=...] pr-tag.js compute [revision-range]`);
  console.log(`    print the authors of the changed apps as JSON`);
  console.log(``);
  console.log(`  pr-tag.js post [--dry] <tags.json>`);
  console.log(`    takes the output of \`compute\` and comment on the PR.`);
  console.log(`    Needs env: REPO, GITHUB_TOKEN, HEAD_SHA (head commit the tags were computed for)`);
  console.log(`    --dry: don't perform the final comment`);
  process.exit(2);
}

async function main() {
  const [cmd, ...args] = process.argv.slice(2);

  switch(cmd){
    case "compute":
      return compute(args);
    case "post":
      return post(args);
  }

  usage();
}

function compute(args) {
  let rev;

  for(const arg of args){
    if(/^-/.test(arg) || rev)
      usage();

    rev = arg;
  }

  if(!rev) rev = "origin/master...";

  const apps = changedApps(rev);
  const authorToApp = {};

  for(const app of apps){
    const metadata = readMetadata(app, rev);
    if(!metadata){
      debug(`Skipping ${app} - no metadata.json`);
      continue;
    }
    let authorField = metadata.author;
    debug(`Changed app: ${app}, author field: ${authorField}`);
    if(!authorField) continue;

    const authors = (Array.isArray(authorField) ? authorField : [authorField])
      .flatMap(a => String(a).split(","))
      .map(parseAuthor)
      .filter(a => {
        if(isGitHubHandle(a)) return true;
        if(a) debug(`Ignoring author "${a}" - not a GitHub username`);
        return false;
      });

    for(const author of authors){
      if(!authorToApp[author])
        authorToApp[author] = new Set();

      authorToApp[author].add(app);
    }
  }

  const tags = {};
  for(const [author, apps] of Object.entries(authorToApp))
    tags[author] = [...apps].sort();

  const pr = process.env.PR_NUM ? Number(process.env.PR_NUM) : null;

  console.log(JSON.stringify({ pr, tags }, null, 2));
}

async function post(args) {
  let dry = false;
  let file;

  for(const arg of args){
    if(arg === "--dry")
      dry = true;
    else if(/^-/.test(arg) || file)
      usage();
    else
      file = arg;
  }
  if(!file) usage();

  const repo = getenv("REPO");
  const token = getenv("GITHUB_TOKEN");
  const headSha = getenv("HEAD_SHA");

  const { prNumber, tags: authorToApp } = readTagsFile(file);

  const pr = await fetchPR({ prNumber, repo, token });

  if(pr.head.sha !== headSha){
    debug(`Skipping PR ${prNumber} - head is ${pr.head.sha}, tags are for ${headSha}`);
    return;
  }

  if(shouldSkip(pr.body)){
    debug("Skipping PR");
    return;
  }

  const prAuthor = parseAuthor(pr.user.login);
  const prevTags = await previousTags({ prNumber, repo, token });
  const output = [];

  for(let [author, apps] of Object.entries(authorToApp)){
    if(author in prevTags){
      apps = new Set([...apps].filter(app => !prevTags[author].has(app)));
      if(apps.size === 0){
        debug(`Skipping ${author} - no new apps`);
        continue;
      }
    }
    if(author == prAuthor){
      debug(`Skipping ${author} - author of this PR`);
      continue;
    }

    output.push(comment.makeLine({ author, apps }));
  }

  if(output.length){
    if(dry){
      for(const out of output)
        console.log(out)
    }else{
      await postComment({
        prNumber,
        repo,
        token,
        comment: output.join("\n"),
      });
    }
  }
}

// { prNumber, tags: { author: Set(apps) } }
function readTagsFile(file) {
  const data = JSON.parse(readFileSync(file, "utf8"));

  if(!Number.isSafeInteger(data.pr) || data.pr <= 0)
    throw new Error(`Invalid PR number: ${JSON.stringify(data.pr)}`);

  if(!data.tags || typeof data.tags !== "object" || Array.isArray(data.tags))
    throw new Error("Invalid tags");

  const tags = {};
  for(const [author, apps] of Object.entries(data.tags)){
    if(!isGitHubHandle(author)){
      debug(`Ignoring author ${JSON.stringify(author)} - not a GitHub username`);
      continue;
    }
    if(!Array.isArray(apps)){
      debug(`Ignoring apps ${JSON.stringify(apps)} for ${author}`);
      continue;
    }

    const validApps = apps.filter(app => {
      if(typeof app === "string" && isAppDir(app)) return true;
      debug(`Ignoring app ${JSON.stringify(app)} for ${author} - not an app directory`);
      return false;
    });

    if(validApps.length)
      tags[author] = new Set(validApps);
  }

  return { prNumber: data.pr, tags };
}

function changedApps(rev) {
  const files = execFileSync(
    "git", ["diff", "--name-only", "-z", rev, "--", "apps/"],
    { encoding: "utf8" }
  ).split("\0").filter(x => x);

  const apps = new Set();
  for(const file of files){
    const m = /^(apps\/[^/]+)\//.exec(file);
    if(m) apps.add(m[1]);
  }

  return [...apps].sort();
}

function readMetadata(app, rev) {
  const [base, head] = rev.split(/\.{2,3}/); // branch1..branch2
  const refs = rev.includes("..")
    ? [head || "HEAD", base || "HEAD"]
    : ["HEAD", rev];

  for(const ref of refs){
    try {
      const json = execFileSync(
        "git", ["show", `${ref}:${app}/metadata.json`],
        { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }
      );
      return JSON.parse(json);
    }catch(e){
      // not present at this ref
    }
  }
}

function isGitHubHandle(name) {
  return /^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/.test(name);
}

function isAppDir(name) {
  return /^apps\/[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(name);
}

const comment = {
  makeLine({ author, apps }) {
    apps = [...apps].sort();

    // ensure parseLine() is updated
    return `Tagging @${author} as the author of ${apps.map(a => `\`${a}\``).join(", ")}`
  },

  parseLine(line) {
    // ensure makeLine() is updated
    const match = /Tagging @(\S+) as the author of (.*)/.exec(line);
    if(!match) return null;

    const [_, author, apps] = match;

    return {
      author: parseAuthor(author),
      apps: apps.split(", ").map(app => app.replace(/`/g, "")),
    };
  },
};

function parseAuthor(author) {
  return author.trim().replace(/^@/, "");
}

// allow skipping of tagging if the PR description contains a specific message
function shouldSkip(desc) {
  return (desc || "")
    .split("\n")
    .filter(line => /^tag-bot: skip\s*$/.test(line))
    .length > 0;
}

// returns { author: Set(apps) }
async function previousTags({ prNumber, repo, token }) {
  const comments = await fetchPRComments({ prNumber, repo, token });

  const tags = {};

  comments
    .filter(({ user: { login, type } }) => type === "Bot" && login === "github-actions[bot]")
    .map(({ body }) => body)
    .flatMap(body =>
      body
        .split("\n")
        .map(comment.parseLine)
        .filter(x => x)
    )
    .forEach(({ author, apps }) => {
      if(!tags[author]) tags[author] = new Set();
      for(const app of apps)
        tags[author].add(app);
    });

  return tags;
}

function fetchPR({ prNumber, repo, token }) {
  return fetchGH({
    path: `/repos/${repo}/pulls/${prNumber}`,
    token
  }).then(({ data }) => JSON.parse(data));
}

async function fetchPRComments({ prNumber, repo, token }) {
  const perPage = 100;
  const comments = [];

  for(let page = 1; ; page++){
    const { data } = await fetchGH({
      path: `/repos/${repo}/issues/${prNumber}/comments?per_page=${perPage}&page=${page}`,
      token
    });
    const batch = JSON.parse(data);
    comments.push(...batch);
    if(batch.length < perPage)
      return comments;
  }
}

function postComment({ prNumber, repo, token, comment }) {
  return fetchGH({
    path: `/repos/${repo}/issues/${prNumber}/comments`,
    token,
    data: { body: comment },
  }).then(({ data }) => JSON.parse(data));
}

function fetchGH({ path, token, data }) {
  return new Promise((resolve, reject) => {
    const payload = data ? JSON.stringify(data) : undefined;
    const headers = {
      "User-Agent": "node.js",
      "Authorization": `Bearer ${token}`,
      "Accept": "application/vnd.github+json"
    };

    if(payload){
      headers["Content-Type"] = "application/json";
      headers["Content-Length"] = Buffer.byteLength(payload);
    }

    const req = https.request({
      hostname: "api.github.com",
      path,
      method: payload ? "POST" : "GET",
      headers,
    }, res => {
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300)
          resolve({ data, headers: res.headers });
        else
          reject(new Error(`GitHub API error: ${res.statusCode}: ${data}`));
      });
    });

    req.on("error", reject);
    if(payload) req.write(payload);
    req.end();
  });
}

function getenv(name, fallback) {
  const val = process.env[name];
  if(!val){
    if(fallback != null) return fallback;

    console.error(`Need environment variable $${name}`);
    process.exit(1);
  }
  return val;
}

function debug(...args) {
  console.error(...args);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
