type MarkdownNode = {
  type: string;
  name?: string;
  value?: string;
  attributes?: Record<string, string>;
  children?: MarkdownNode[];
};

type RepoCardAttributes = {
  owner?: string;
  repo?: string;
  description?: string;
  url?: string;
};

const CARD_PATTERN = /^::github-repo-card\{(?<attributes>.*)\}$/;
const ATTRIBUTE_PATTERN =
  /(?<key>[a-zA-Z][\w-]*)=(?:"(?<quotedValue>[^"]*)"|“(?<smartQuotedValue>[^”]*)”)/g;

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function parseAttributes(value: string) {
  const attributes: RepoCardAttributes = {};

  for (const match of value.matchAll(ATTRIBUTE_PATTERN)) {
    const key = match.groups?.key;
    const attrValue =
      match.groups?.quotedValue ?? match.groups?.smartQuotedValue;

    if (!key || attrValue === undefined) continue;

    if (
      key === "owner" ||
      key === "repo" ||
      key === "description" ||
      key === "url"
    ) {
      attributes[key] = attrValue;
    }
  }

  return attributes;
}

function buildRepoCardHtml(attributes: Required<RepoCardAttributes>) {
  const owner = escapeHtml(attributes.owner);
  const repo = escapeHtml(attributes.repo);
  const description = escapeHtml(attributes.description);
  const url = escapeHtml(attributes.url);

  return `<a class="github-repo-card" href="${url}" target="_blank" rel="noreferrer">
  <span class="github-repo-card__header">
    <svg class="github-repo-card__icon" aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 1.8 5.4 2.1 5.4 2.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 8.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
    </svg>
    <span class="github-repo-card__name">${owner}/${repo}</span>
  </span>
  <span class="github-repo-card__description">${description}</span>
  <span class="github-repo-card__meta">github.com</span>
</a>`;
}

function toPlainText(node: MarkdownNode): string {
  if (node.value) return node.value;
  return node.children?.map(toPlainText).join("") ?? "";
}

function createRepoCardNode(node: MarkdownNode): MarkdownNode | undefined {
  if (
    node.type.endsWith("Directive") &&
    node.name === "github-repo-card" &&
    node.attributes
  ) {
    const attributes = node.attributes as RepoCardAttributes;
    if (!attributes.owner || !attributes.repo || !attributes.url) {
      return undefined;
    }

    return {
      type: "html",
      value: buildRepoCardHtml({
        owner: attributes.owner,
        repo: attributes.repo,
        description: attributes.description ?? "",
        url: attributes.url,
      }),
    };
  }

  if (node.type !== "paragraph" || !node.children?.length) {
    return undefined;
  }

  const text = toPlainText(node).trim();
  if (!text) {
    return undefined;
  }

  const match = text.match(CARD_PATTERN);
  if (!match?.groups?.attributes) {
    return undefined;
  }

  const attributes = parseAttributes(match.groups.attributes);
  if (!attributes.owner || !attributes.repo || !attributes.url) {
    return undefined;
  }

  return {
    type: "html",
    value: buildRepoCardHtml({
      owner: attributes.owner,
      repo: attributes.repo,
      description: attributes.description ?? "",
      url: attributes.url,
    }),
  };
}

function transformRepoCards(node: MarkdownNode) {
  if (!node.children) return;

  node.children = node.children.map(child => {
    const repoCardNode = createRepoCardNode(child);
    if (repoCardNode) return repoCardNode;

    transformRepoCards(child);
    return child;
  });
}

export function remarkGitHubRepoCard() {
  return (tree: MarkdownNode) => {
    transformRepoCards(tree);
  };
}
