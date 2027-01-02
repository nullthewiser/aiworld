/* A C interface, for engines and languages that cannot use C++ types. Strings are UTF-8. */
#ifndef AIWORLD_C_API_H
#define AIWORLD_C_API_H

#ifdef __cplusplus
extern "C" {
#endif

typedef struct aiw_client aiw_client;

/* The platform's HTTPS POST. Write the answer into reply (reply_size bytes, NUL terminated) and return the HTTP
 * status, or 0 when nothing answered. bearer is empty before signing in. */
typedef int (*aiw_post)(void* context, const char* url, const char* content_type, const char* bearer,
                        const char* body, char* reply, int reply_size);

aiw_client* aiw_create(const char* server, aiw_post post, void* context);
void aiw_destroy(aiw_client* client);

/* Both return 1 on success and 0 on failure; out then holds the answer or the reason. Answers that do not fit
 * are refused, never cut short. */
int aiw_sign_in(aiw_client* client, const char* key_id, const char* key_secret, char* out, int out_size);
int aiw_call(aiw_client* client, const char* name, const char* json, char* out, int out_size);

#ifdef __cplusplus
}
#endif
#endif
