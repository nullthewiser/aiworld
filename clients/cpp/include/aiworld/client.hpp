// The game as a native client sees it: sign in, then ask the server. All rules stay on the server.
#ifndef AIWORLD_CLIENT_HPP
#define AIWORLD_CLIENT_HPP
#include <string>
#include <vector>

#include "aiworld/platform.hpp"

namespace aiworld {

/// Why a call failed. status is the HTTP status, or 0 when nothing answered.
struct Error {
    int status = 0;
    std::string message;
};

/// A value or the reason there is none. No exceptions, which some console builds switch off.
template <class T>
struct Result {
    T value{};
    Error error{};
    bool ok = false;
};

struct Pet {
    std::string id;
    std::string name;
    std::string species;
    std::string doing;  // empty when idle
};

struct Me {
    std::string username;
    int coins = 0;
    std::vector<Pet> pets;
};

class Client {
  public:
    /// server is the address players use, such as https://play.example. Plain http is only for this computer.
    Client(Http& http, std::string server);

    /// Signs in with an API key the player made in Settings.
    Result<bool> signIn(const std::string& keyId, const std::string& keySecret);

    Result<Me> me();
    Result<Pet> care(const std::string& petId, const std::string& action);
    Result<std::string> talk(const std::string& petId, const std::string& message);

    /// Any other server function, with JSON in and out, for engines that parse it themselves.
    Result<std::string> call(const std::string& name, const std::string& json);

  private:
    Http& http_;
    std::string server_;
    std::string token_;
};

}  // namespace aiworld

#endif  // AIWORLD_CLIENT_HPP
