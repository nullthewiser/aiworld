#include "aiworld/c_api.h"

#include <cstring>
#include <string>
#include <vector>

#include "aiworld/client.hpp"

namespace {

// Room for the largest answer the game server gives.
constexpr int replyRoom = 256 * 1024;

class Callback : public aiworld::Http {
  public:
    Callback(aiw_post post, void* context) : post_(post), context_(context) {}
    aiworld::Response post(const aiworld::Request& request) override {
        std::vector<char> reply(replyRoom, '\0');
        const int status = post_(context_, request.url.c_str(), request.contentType.c_str(), request.bearer.c_str(),
                                 request.body.c_str(), reply.data(), replyRoom);
        reply.back() = '\0';
        return {status, reply.data()};
    }

  private:
    aiw_post post_;
    void* context_;
};

int give(bool ok, const std::string& text, char* out, int size) {
    if (out == nullptr || size <= 0) return 0;
    const bool fits = text.size() < static_cast<std::size_t>(size);
    const std::string said = fits ? text : std::string("the answer does not fit");
    const std::size_t length = said.size() < static_cast<std::size_t>(size) ? said.size() : size - 1U;
    std::memcpy(out, said.data(), length);
    out[length] = '\0';
    return ok && fits ? 1 : 0;
}

}  // namespace

struct aiw_client {
    Callback http;
    aiworld::Client client;
    aiw_client(const char* server, aiw_post post, void* context) : http(post, context), client(http, server) {}
};

extern "C" {

aiw_client* aiw_create(const char* server, aiw_post post, void* context) {
    if (server == nullptr || post == nullptr) return nullptr;
    return new aiw_client(server, post, context);
}

void aiw_destroy(aiw_client* client) { delete client; }

int aiw_sign_in(aiw_client* client, const char* key_id, const char* key_secret, char* out, int out_size) {
    if (client == nullptr || key_id == nullptr || key_secret == nullptr) return 0;
    const auto result = client->client.signIn(key_id, key_secret);
    return give(result.ok, result.ok ? "" : result.error.message, out, out_size);
}

int aiw_call(aiw_client* client, const char* name, const char* json, char* out, int out_size) {
    if (client == nullptr || name == nullptr || json == nullptr) return 0;
    const auto result = client->client.call(name, json);
    return give(result.ok, result.ok ? result.value : result.error.message, out, out_size);
}

}  // extern "C"
