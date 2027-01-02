#define DOCTEST_CONFIG_IMPLEMENT_WITH_MAIN
#include <doctest/doctest.h>

#include <cstring>
#include <deque>
#include <string>
#include <vector>

#include "aiworld/c_api.h"
#include "aiworld/client.hpp"

namespace {

struct FakeHttp : aiworld::Http {
    std::deque<aiworld::Response> answers;
    std::vector<aiworld::Request> asked;
    aiworld::Response post(const aiworld::Request& request) override {
        asked.push_back(request);
        if (answers.empty()) return {};
        const auto next = answers.front();
        answers.pop_front();
        return next;
    }
};

const aiworld::Response token{200, R"({"access_token":"t0ken"})"};

struct SignedIn {
    FakeHttp http;
    aiworld::Client client{http, "https://play.test"};
    SignedIn() {
        http.answers.push_back(token);
        REQUIRE(client.signIn("id", "secret").ok);
    }
};

}  // namespace

TEST_CASE("signing in sends the key as a form, with awkward characters encoded") {
    FakeHttp http;
    http.answers.push_back(token);
    aiworld::Client client(http, "https://play.test");
    CHECK(client.signIn("a b", "s&=/\xC3\xA9").ok);
    CHECK(http.asked[0].url == "https://play.test/auth/connect/token");
    CHECK(http.asked[0].bearer.empty());
    CHECK(http.asked[0].body == "grant_type=client_credentials&client_id=a%20b&client_secret=s%26%3D%2F%C3%A9");
}

TEST_CASE("a key is never sent over plain http to another computer") {
    FakeHttp http;
    aiworld::Client away(http, "http://play.test");
    CHECK_FALSE(away.signIn("id", "secret").ok);
    CHECK(http.asked.empty());
    http.answers.push_back(token);
    aiworld::Client here(http, "http://127.0.0.1:8080");
    CHECK(here.signIn("id", "secret").ok);
    http.answers.push_back(token);
    aiworld::Client named(http, "http://localhost:8080");
    CHECK(named.signIn("id", "secret").ok);
}

TEST_CASE("a refused or unreadable sign-in says why and leaves nobody signed in") {
    FakeHttp http;
    aiworld::Client client(http, "https://play.test");
    http.answers.push_back({400, R"({"message":"no such key"})"});
    CHECK(client.signIn("id", "x").error.message == "no such key");
    http.answers.push_back({500, "<html>"});
    CHECK(client.signIn("id", "x").error.message == "the server refused the request");
    CHECK(client.signIn("id", "x").error.message == "the server did not answer");
    http.answers.push_back({200, "[]"});
    CHECK(client.signIn("id", "x").error.message == "the answer held no token");
    CHECK(client.me().error.status == 401);
}

TEST_CASE("reads the player and their characters") {
    SignedIn it;
    it.http.answers.push_back(
        {200, R"({"username":"ann","coins":50,"pets":[{"id":"p1","name":"Willow","species":"fox","doing":"eating"}]})"});
    const auto me = it.client.me();
    REQUIRE(me.ok);
    CHECK(me.value.username == "ann");
    CHECK(me.value.coins == 50);
    REQUIRE(me.value.pets.size() == 1);
    CHECK(me.value.pets[0].name == "Willow");
    CHECK(me.value.pets[0].doing == "eating");
    CHECK(it.http.asked[1].url == "https://play.test/api/rpc/me");
    CHECK(it.http.asked[1].bearer == "t0ken");
}

TEST_CASE("missing or mistyped fields are left empty") {
    SignedIn it;
    it.http.answers.push_back({200, R"({"coins":"many","pets":{}})"});
    const auto me = it.client.me();
    CHECK(me.ok);
    CHECK(me.value.coins == 0);
    CHECK(me.value.pets.empty());
    it.http.answers.push_back({200, "{}"});
    CHECK(it.client.care("p1", "feed").value.id.empty());
}

TEST_CASE("care and talk send what was asked") {
    SignedIn it;
    it.http.answers.push_back({200, R"({"pet":{"id":"p1","name":"Willow"}})"});
    CHECK(it.client.care("p1", "feed").value.name == "Willow");
    CHECK(it.http.asked[1].body == R"({"action":"feed","petId":"p1"})");
    it.http.answers.push_back({200, R"({"reply":"hello"})"});
    CHECK(it.client.talk("p1", "hi \"you\" \xFF").value == "hello");
    CHECK(it.http.asked[2].body.find(R"(hi \"you\")") != std::string::npos);
}

TEST_CASE("a failed call carries the reason through") {
    SignedIn it;
    it.http.answers.push_back({403, R"({"message":"not yours"})"});
    CHECK(it.client.care("p2", "feed").error.message == "not yours");
    it.http.answers.push_back({200, "nonsense"});
    CHECK(it.client.me().error.message == "the answer could not be read");
}

namespace {

int post(void* context, const char* url, const char*, const char*, const char*, char* reply, int size) {
    const bool signingIn = std::strstr(url, "/connect/token") != nullptr;
    const std::string answer = signingIn ? token.body : *static_cast<std::string*>(context);
    std::strncpy(reply, answer.c_str(), static_cast<std::size_t>(size) - 1);
    return 200;
}

}  // namespace

TEST_CASE("the C interface signs in and calls, and never cuts an answer short") {
    std::string answer = R"({"ok":true})";
    aiw_client* client = aiw_create("https://play.test", post, &answer);
    REQUIRE(client != nullptr);
    char out[64];
    CHECK(aiw_call(client, "me", "{}", out, sizeof out) == 0);
    CHECK(std::string(out) == "sign in first");
    CHECK(aiw_sign_in(client, "id", "secret", out, sizeof out) == 1);
    CHECK(aiw_call(client, "me", "{}", out, sizeof out) == 1);
    CHECK(std::string(out) == answer);
    CHECK(aiw_call(client, "me", "{}", out, 5) == 0);
    CHECK(std::string(out) == "the ");
    CHECK(aiw_call(client, "me", "{}", nullptr, 5) == 0);
    CHECK(aiw_call(client, "me", "{}", out, 0) == 0);
    aiw_destroy(client);
}

TEST_CASE("the C interface refuses missing arguments") {
    char out[8];
    CHECK(aiw_create(nullptr, post, nullptr) == nullptr);
    CHECK(aiw_create("https://play.test", nullptr, nullptr) == nullptr);
    CHECK(aiw_sign_in(nullptr, "a", "b", out, sizeof out) == 0);
    CHECK(aiw_call(nullptr, "me", "{}", out, sizeof out) == 0);
    aiw_destroy(nullptr);
}
