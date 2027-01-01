// Your own Google sign-in (gcloud auth application-default login), through Google's library.
import { GoogleAuth } from 'google-auth-library';

const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

export const googleToken = (): Promise<string> => auth.getAccessToken() as Promise<string>;
