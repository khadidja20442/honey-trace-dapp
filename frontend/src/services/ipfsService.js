import { CID } from "multiformats/cid";

const API_URL = (
  import.meta.env.VITE_IPFS_API_URL ||
  "http://127.0.0.1:8787"
).trim().replace(/\/+$/, "");

const POLICIES = {
  "batch-image": {
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
    maxFileSize: 5_000_000,
    typeMessage: "Please select a JPEG, PNG, or WebP image.",
    sizeMessage: "The batch image must be 5 MB or smaller.",
  },

  "analysis-certificate": {
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
    maxFileSize: 10_000_000,
    typeMessage: "Please select a PDF, JPEG, or PNG certificate.",
    sizeMessage: "The analysis certificate must be 10 MB or smaller.",
  },
};

export function validateIpfsFile(file, kind) {
  if (!Object.hasOwn(POLICIES, kind)) {
    throw new Error("Invalid attachment kind.");
  }

  if (!(file instanceof File)) {
    throw new Error("Please select a file.");
  }

  const policy = POLICIES[kind];

  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  if (!policy.mimeTypes.includes(file.type)) {
    throw new Error(policy.typeMessage);
  }

  if (file.size > policy.maxFileSize) {
    throw new Error(policy.sizeMessage);
  }
}

function parseCid(value) {
  try {
    if (typeof value !== "string" || !value.trim()) {
      throw new Error();
    }

    return CID.parse(value.trim()).toString();
  } catch {
    throw new Error("The file reference is not a valid IPFS CID.");
  }
}

function getGatewayBase() {
  const value =
    import.meta.env.VITE_IPFS_GATEWAY_URL?.trim();

  if (!value) {
    throw new Error("The IPFS gateway URL is not configured.");
  }

  try {
    const gateway = new URL(value);

    if (
      gateway.protocol !== "https:" ||
      gateway.username ||
      gateway.password ||
      gateway.pathname !== "/" ||
      gateway.search ||
      gateway.hash
    ) {
      throw new Error();
    }

    return gateway.origin;
  } catch {
    throw new Error(
      "Configure the IPFS gateway as https://your-gateway.mypinata.cloud without a path."
    );
  }
}

export function getIpfsFileUrl(cid) {
  const validCid = parseCid(cid);
  return `${getGatewayBase()}/ipfs/${validCid}`;
}

async function fetchWithMessage(url, options, message) {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error(message);
  }
}

function getUploadError(status) {
  if (status === 401 || status === 403) {
    return "The upload was not authorized or the upload link expired. Please try again.";
  }

  if (status === 413) {
    return "The file exceeds the upload size limit.";
  }

  if (status === 429) {
    return "The upload service limit was reached. Please try again later.";
  }

  if (status === 400 || status === 415) {
    return "The upload was rejected. Check the file type and size, then try again.";
  }

  return "The file could not be uploaded. Please try again.";
}

export async function uploadFileToIpfs(file, kind) {
  // Check the file and gateway before uploading anything.
  validateIpfsFile(file, kind);
  const gatewayBase = getGatewayBase();

  // Request a fresh upload URL from the local server.
  const linkResponse = await fetchWithMessage(
    `${API_URL}/api/ipfs/upload-url`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ kind }),
    },
    "Cannot reach the IPFS server. Check that it is running and that the frontend origin is allowed."
  );

  if (!linkResponse.ok) {
    if (linkResponse.status === 403) {
      throw new Error(
        "The frontend address is not allowed by the IPFS server."
      );
    }

    throw new Error(
      "Could not create an upload link. Check the IPFS server configuration and try again."
    );
  }

  const linkData = await linkResponse.json().catch(() => null);

  if (
    typeof linkData?.url !== "string" ||
    !linkData.url.startsWith("https://")
  ) {
    throw new Error(
      "The IPFS server returned an invalid upload link."
    );
  }

  // Upload directly to Pinata using the temporary URL.
  const formData = new FormData();
  formData.append("file", file);
  formData.append("network", "public");

  const uploadResponse = await fetchWithMessage(
    linkData.url,
    {
      method: "POST",
      body: formData,
    },
    "Cannot reach the upload service. Check your internet connection and try again."
  );

  if (!uploadResponse.ok) {
    throw new Error(getUploadError(uploadResponse.status));
  }

  const uploadData = await uploadResponse.json().catch(() => null);
  const cid = parseCid(uploadData?.data?.cid);

  return {
    cid,
    url: `${gatewayBase}/ipfs/${cid}`,
  };
}