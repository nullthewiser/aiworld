// The platform adapter for a PC, on libcurl, and a small program that uses it. Consoles write their own.
//   AIWORLD_KEY_ID=... AIWORLD_KEY_SECRET=... aiworld-console https://play.example
#include <curl/curl.h>

#include <cstdio>
#include <cstdlib>
#include <string>

#include "aiworld/client.hpp"

namespace {

std::size_t collect(char* data, std::size_t size, std::size_t count, void* into) {
    static_cast<std::string*>(into)->append(data, size * count);
    return size * count;
}

class CurlHttp : public aiworld::Http {
  public:
    aiworld::Response post(const aiworld::Request& request) override {
        aiworld::Response response;
        CURL* handle = curl_easy_init();
        if (handle == nullptr) return response;
        curl_slist* headers = curl_slist_append(nullptr, ("Content-Type: " + request.contentType).c_str());
        if (!request.bearer.empty()) {
            headers = curl_slist_append(headers, ("Authorization: Bearer " + request.bearer).c_str());
        }
        curl_easy_setopt(handle, CURLOPT_URL, request.url.c_str());
        curl_easy_setopt(handle, CURLOPT_HTTPHEADER, headers);
        curl_easy_setopt(handle, CURLOPT_POSTFIELDS, request.body.c_str());
        curl_easy_setopt(handle, CURLOPT_WRITEFUNCTION, collect);
        curl_easy_setopt(handle, CURLOPT_WRITEDATA, &response.body);
        curl_easy_setopt(handle, CURLOPT_TIMEOUT, 30L);
        if (curl_easy_perform(handle) == CURLE_OK) {
            long status = 0;
            curl_easy_getinfo(handle, CURLINFO_RESPONSE_CODE, &status);
            response.status = static_cast<int>(status);
        }
        curl_slist_free_all(headers);
        curl_easy_cleanup(handle);
        return response;
    }
};

std::string environment(const char* name) {
    const char* value = std::getenv(name);
    return value == nullptr ? "" : value;
}

}  // namespace

int main(int count, char** arguments) {
    if (count != 2) {
        std::puts("usage: aiworld-console <server address>");
        return 2;
    }
    CurlHttp http;
    aiworld::Client client(http, arguments[1]);
    const auto signedIn = client.signIn(environment("AIWORLD_KEY_ID"), environment("AIWORLD_KEY_SECRET"));
    if (!signedIn.ok) {
        std::printf("could not sign in: %s\n", signedIn.error.message.c_str());
        return 1;
    }
    const auto me = client.me();
    if (!me.ok) {
        std::printf("could not load: %s\n", me.error.message.c_str());
        return 1;
    }
    std::printf("%s has %d coins\n", me.value.username.c_str(), me.value.coins);
    for (const auto& pet : me.value.pets) std::printf("- %s the %s\n", pet.name.c_str(), pet.species.c_str());
    return 0;
}
